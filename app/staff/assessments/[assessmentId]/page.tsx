import Link from "next/link";
import { notFound } from "next/navigation";
import { requireDemoRole } from "@/lib/demo-view";
import { getPrisma } from "@/lib/prisma";
import { formatRegistryDateTime } from "@/lib/registry-time";
import { isLateSubmission, parseSubmissionRouteId } from "@/lib/submission-policy";

export default async function StaffAssessmentPage({
  params,
}: {
  params: Promise<{ assessmentId: string }>;
}) {
  await requireDemoRole("staff");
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
        orderBy: [{ submittedAt: "desc" }, { id: "desc" }],
        select: {
          id: true,
          fileName: true,
          submittedAt: true,
          student: { select: { studentId: true, fullName: true } },
        },
      },
    },
  });
  if (!assessment) {
    notFound();
  }

  return (
    <main className="space-y-6">
      <Link href="/staff/assessments" className="text-sm underline underline-offset-4">Back to assessments</Link>
      <div className="space-y-1">
        <h1 className="text-3xl font-semibold tracking-tight">{assessment.title}</h1>
        <p>{assessment.module}</p>
        <p className="text-sm text-muted-foreground">Due {formatRegistryDateTime(assessment.deadline)} (Dhaka time)</p>
      </div>
      <section aria-labelledby="submissions-heading" className="space-y-3 border-t pt-4">
        <h2 id="submissions-heading" className="text-xl font-semibold">Submissions</h2>
        {assessment.submissions.length === 0 ? (
          <p className="text-sm text-muted-foreground">No submissions yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b">
                <tr>
                  <th scope="col" className="py-2 pr-4">Student</th>
                  <th scope="col" className="py-2 pr-4">File</th>
                  <th scope="col" className="py-2">Submitted (Dhaka time)</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {assessment.submissions.map((submission) => (
                  <tr key={submission.id}>
                    <td className="py-2 pr-4">{submission.student.fullName} ({submission.student.studentId})</td>
                    <td className="py-2 pr-4">
                      <a href={`/api/submissions/${submission.id}`} download className="break-all underline underline-offset-4">
                        {submission.fileName}
                      </a>
                    </td>
                    <td className="py-2">
                      <time dateTime={submission.submittedAt.toISOString()}>{formatRegistryDateTime(submission.submittedAt)}</time>
                      {isLateSubmission(submission.submittedAt, assessment.deadline) && (
                        <span className="ml-2 font-semibold text-destructive">Late</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
