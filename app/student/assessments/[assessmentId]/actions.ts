"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import { getPrisma } from "@/lib/prisma";
import { readSubmissionFile } from "@/lib/submission-files";
import { requireSubmissionStudent } from "@/lib/submission-student";

export type SubmissionFormState = { error?: string };

export async function submitAssessment(
  assessmentId: number,
  _previousState: SubmissionFormState,
  formData: FormData,
): Promise<SubmissionFormState> {
  const student = await requireSubmissionStudent();
  const file = await readSubmissionFile(formData.get("submission"));
  if ("error" in file) {
    return { error: file.error };
  }

  const prisma = getPrisma();
  for (let attempt = 0; ; attempt += 1) {
    try {
      const error = await prisma.$transaction(async (tx) => {
        const assessment = await tx.assessment.findUnique({
          where: { id: assessmentId },
          select: { deadline: true },
        });
        if (!assessment) {
          return "This assessment is no longer available.";
        }

        const key = { assessmentId, studentId: student.id };
        const existing = await tx.submission.findUnique({
          where: { assessmentId_studentId: key },
          select: { id: true },
        });
        const submittedAt = new Date();
        if (existing && submittedAt >= assessment.deadline) {
          return "The deadline has passed. Your existing submission was kept.";
        }

        const data = { ...file, submittedAt };
        if (existing) {
          await tx.submission.update({ where: { id: existing.id }, data });
        } else {
          await tx.submission.create({ data: { ...key, ...data } });
        }
        return null;
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      if (error) {
        return { error };
      }
      break;
    } catch (error) {
      const concurrentWrite = error instanceof Prisma.PrismaClientKnownRequestError &&
        (error.code === "P2002" || error.code === "P2034");
      if (concurrentWrite && attempt < 2) {
        continue;
      }
      console.error("Submission save failed.", error instanceof Error ? error.name : typeof error);
      return { error: "The submission could not be saved. Please try again." };
    }
  }

  const studentPath = `/student/assessments/${assessmentId}`;
  revalidatePath(`/staff/assessments/${assessmentId}`);
  revalidatePath(studentPath);
  redirect(`${studentPath}?saved=1`);
}
