import Link from "next/link";
import { notFound } from "next/navigation";
import { getPrisma } from "@/lib/prisma";
import { formatRegistryDateTime } from "@/lib/registry-time";
import { isLateSubmission, parseSubmissionRouteId } from "@/lib/submission-policy";
import { requireSubmissionStudent } from "@/lib/submission-student";
import { SubmissionForm } from "./submission-form";

export default async function StudentAssessmentPage({
  params,
  searchParams,
}: {
  params: Promise<{ assessmentId: string }>;
  searchParams: Promise<{ saved?: string | string[] }>;
}) {
  const student = await requireSubmissionStudent();
  const id = parseSubmissionRouteId((await params).assessmentId);
  if (id === null) {
    notFound();
  }

  const assessment = await getPrisma().assessment.findUnique({
    where: { id },
    select: {
      title: true,
      module: true,
      deadline: true,
      submissions: {
        where: { studentId: student.id },
        select: { id: true, fileName: true, submittedAt: true },
      },
    },
  });
  if (!assessment) {
    notFound();
  }

  const { saved } = await searchParams;
  const [submission] = assessment.submissions;
  const now = new Date();

  return (
    <main className="space-y-6">
      <Link href="/student" className="text-sm underline underline-offset-4">Back to assessments</Link>
      <div className="space-y-1">
        <h1 className="text-3xl font-semibold tracking-tight">{assessment.title}</h1>
        <p>{assessment.module}</p>
        <p className="text-sm text-muted-foreground">Due {formatRegistryDateTime(assessment.deadline)} (Dhaka time)</p>
      </div>
      <section aria-labelledby="submission-heading" className="space-y-4 border-t pt-4">
        <h2 id="submission-heading" className="text-xl font-semibold">Your submission</h2>
        {saved === "1" && submission && <p role="status">Submission saved.</p>}
        {submission ? (
          <div className="space-y-1">
            <a href={`/api/submissions/${submission.id}`} download className="break-all font-medium underline underline-offset-4">
              {submission.fileName}
            </a>
            <p className="text-sm">
              Submitted {formatRegistryDateTime(submission.submittedAt)} (Dhaka time)
              {isLateSubmission(submission.submittedAt, assessment.deadline) && (
                <span className="ml-2 font-semibold text-destructive">Late</span>
              )}
            </p>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">No file submitted yet.</p>
        )}
        {submission && now >= assessment.deadline ? (
          <p className="text-sm text-muted-foreground">The deadline has passed. Replacements are closed.</p>
        ) : (
          <>
            {!submission && now > assessment.deadline && (
              <p className="text-sm text-destructive">A submission now will be marked late.</p>
            )}
            <SubmissionForm assessmentId={id} replacing={Boolean(submission)} />
          </>
        )}
      </section>
    </main>
  );
}
