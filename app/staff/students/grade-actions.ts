"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import { requireDemoRole } from "@/lib/demo-view";
import { parseMark } from "@/lib/grades";
import { getPrisma } from "@/lib/prisma";

export type GradeState = { mark: string; error?: string; saved?: boolean };

export async function saveGrade(
  studentId: string,
  assessmentId: number,
  _previousState: GradeState,
  formData: FormData,
): Promise<GradeState> {
  await requireDemoRole("staff");
  const value = formData.get("mark");
  const markInput = typeof value === "string" ? value.trim() : "";
  const mark = parseMark(markInput);
  if (mark === null) {
    return { mark: markInput, error: "Enter a whole-number mark from 0 to 100." };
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
      const assessment = await tx.assessment.findUnique({
        where: { id: assessmentId },
        select: { id: true },
      });
      if (!assessment) {
        return "This assessment is no longer available.";
      }
      const marksheet = await tx.marksheet.findUnique({
        where: { studentId: student.id },
        select: { published: true },
      });
      if (marksheet?.published) {
        return "Withhold the marksheet before editing grades.";
      }
      await tx.grade.upsert({
        where: { assessmentId_studentId: { assessmentId, studentId: student.id } },
        create: { assessmentId, studentId: student.id, mark },
        update: { mark },
      });
      return null;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (transactionError) {
    console.error("saveGrade failed", transactionError);
    return { mark: markInput, error: "The grade could not be saved. Refresh the record and try again." };
  }

  if (error) {
    return { mark: markInput, error };
  }

  const studentPath = `/staff/students/${encodeURIComponent(studentId)}`;
  revalidatePath(studentPath);
  revalidatePath("/student");
  return { mark: String(mark), saved: true };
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
