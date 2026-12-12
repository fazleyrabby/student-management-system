"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import { requireDemoRole } from "@/lib/demo-view";
import { parseMark } from "@/lib/grades";
import { getPrisma } from "@/lib/prisma";

export type GradeState = {
  values?: Record<number, string>;
  fieldErrors?: Record<number, string>;
  error?: string;
  message?: string;
};

export async function saveGrades(
  studentId: string,
  originalMarks: Record<number, number>,
  _previousState: GradeState,
  formData: FormData,
): Promise<GradeState> {
  await requireDemoRole("staff");
  const values: Record<number, string> = {};
  const fieldErrors: Record<number, string> = {};
  const changes: { assessmentId: number; mark: number }[] = [];

  for (const [name, value] of formData) {
    if (!name.startsWith("mark-")) continue;
    const suffix = name.slice("mark-".length);
    const assessmentId = Number(suffix);
    if (!/^[1-9]\d*$/.test(suffix) || assessmentId > 2_147_483_647 ||
      Object.hasOwn(values, assessmentId) || typeof value !== "string") {
      return { values, error: "The submitted marks were invalid. Refresh the record and try again." };
    }

    const input = value.trim();
    values[assessmentId] = input;
    const originalMark = originalMarks[assessmentId];
    if (input === "" && originalMark === undefined) continue;

    const mark = parseMark(input);
    if (mark === null) {
      fieldErrors[assessmentId] = "Enter a whole-number mark from 0 to 100.";
    } else if (mark !== originalMark) {
      changes.push({ assessmentId, mark });
    }
  }
  if (Object.keys(fieldErrors).length > 0) {
    return { values, fieldErrors, error: "Correct the highlighted marks and try again." };
  }
  if (changes.length === 0) {
    return { values, message: "No changes to save." };
  }

  let error: string | null;
  try {
    error = await getPrisma().$transaction(async (tx) => {
      const student = await tx.student.findUnique({
        where: { studentId },
        select: { id: true },
      });
      if (!student) {
        return "This student record is no longer available.";
      }
      const marksheet = await tx.marksheet.findUnique({
        where: { studentId: student.id },
        select: { published: true },
      });
      if (marksheet?.published) {
        return "Withhold the marksheet before editing grades.";
      }
      const assessmentCount = await tx.assessment.count({
        where: { id: { in: changes.map(({ assessmentId }) => assessmentId) } },
      });
      if (assessmentCount !== changes.length) {
        return "An assessment is no longer available. Refresh the record and try again.";
      }
      for (const { assessmentId, mark } of changes) {
        await tx.grade.upsert({
          where: { assessmentId_studentId: { assessmentId, studentId: student.id } },
          create: { assessmentId, studentId: student.id, mark },
          update: { mark },
        });
      }
      return null;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (transactionError) {
    console.error("saveGrades failed", transactionError);
    return { values, error: "The marks could not be saved. Refresh the record and try again." };
  }

  if (error) {
    return { values, error };
  }

  const studentPath = `/staff/students/${encodeURIComponent(studentId)}`;
  revalidatePath(studentPath);
  revalidatePath("/student");
  return { message: "Marks saved." };
}

export async function setMarksheetPublished(studentId: string, formData: FormData) {
  await requireDemoRole("staff");
  const intent = formData.get("intent");
  if (intent !== "publish" && intent !== "withhold") {
    return;
  }

  const prisma = getPrisma();
  const student = await prisma.student.findUnique({
    where: { studentId },
    select: { id: true },
  });
  if (!student) {
    redirect("/staff");
  }

  await prisma.marksheet.upsert({
    where: { studentId: student.id },
    create: { studentId: student.id, published: intent === "publish" },
    update: { published: intent === "publish" },
  });

  const studentPath = `/staff/students/${encodeURIComponent(studentId)}`;
  revalidatePath(studentPath);
  revalidatePath("/student");
  redirect(`${studentPath}#results`);
}
