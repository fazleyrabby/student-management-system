import Link from "next/link";
import { notFound } from "next/navigation";
import type { Prisma } from "@/generated/prisma/client";
import { Button } from "@/components/ui/button";
import { formatDateOnly } from "@/lib/date-only";
import { requireDemoRole } from "@/lib/demo-view";
import { formatFee, isOverdue, outstandingBalance, registryToday, totalPaid } from "@/lib/fees";
import { classifyMark } from "@/lib/grades";
import { getPrisma } from "@/lib/prisma";
import { formatRegistryDateTime } from "@/lib/registry-time";
import { saveStudent } from "../actions";
import { assignFee, recordPayment, type PaymentState } from "../fee-actions";
import { FeeAssignmentForm } from "../fee-assignment-form";
import { GradeForm } from "../grade-form";
import { saveGrade, setMarksheetPublished } from "../grade-actions";
import { PaymentForm } from "../payment-form";
import { StudentForm } from "../student-form";

type FeeRecord = {
  amount: Prisma.Decimal;
  dueDate: Date;
  payments: { id: number; amount: Prisma.Decimal; paidOn: Date; reference: string }[];
};

export default async function StudentDetailPage({
  params,
}: {
  params: Promise<{ studentId: string }>;
}) {
  await requireDemoRole("staff");
  const { studentId } = await params;
  const prisma = getPrisma();
  const [student, programmes, assessments] = await Promise.all([
    prisma.student.findUnique({
      where: { studentId },
      select: {
        studentId: true,
        fullName: true,
        email: true,
        dateOfBirth: true,
        programmeId: true,
        academicYear: true,
        status: true,
        programme: { select: { defaultFee: true } },
        marksheet: { select: { published: true } },
        grades: { select: { assessmentId: true, mark: true } },
        fee: {
          select: {
            amount: true,
            dueDate: true,
            payments: {
              orderBy: [{ paidOn: "desc" }, { id: "desc" }],
              select: { id: true, amount: true, paidOn: true, reference: true },
            },
          },
        },
      },
    }),
    prisma.programme.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.assessment.findMany({
      orderBy: [{ deadline: "asc" }, { id: "asc" }],
      select: { id: true, title: true, module: true, deadline: true },
    }),
  ]);
  if (!student) {
    notFound();
  }

  return (
    <main className="space-y-6">
      <Link href="/staff" className="text-sm underline underline-offset-4">Back to students</Link>
      <div className="space-y-1">
        <h1 className="text-3xl font-semibold tracking-tight">{student.fullName}</h1>
        <p className="text-sm text-muted-foreground">Student ID {student.studentId}</p>
      </div>
      <StudentForm
        programmes={programmes}
        initialValues={{
          fullName: student.fullName,
          email: student.email,
          dateOfBirth: formatDateOnly(student.dateOfBirth),
          programmeId: String(student.programmeId),
          academicYear: student.academicYear,
          status: student.status,
        }}
        saveStudentAction={saveStudent.bind(null, student.studentId)}
      />
      <section id="fees" aria-labelledby="fees-heading" className="space-y-3 border-t pt-6">
        <h2 id="fees-heading" className="text-xl font-semibold">Fees</h2>
        {student.fee ? (
          <FeeSection
            fee={student.fee}
            recordPaymentAction={recordPayment.bind(null, student.studentId)}
          />
        ) : student.programme.defaultFee === null ? (
          <p>This programme has no default fee configured.</p>
        ) : (
          <>
            <p>Programme fee <strong>{formatFee(student.programme.defaultFee)}</strong></p>
            <FeeAssignmentForm assignFeeAction={assignFee.bind(null, student.studentId)} />
          </>
        )}
      </section>
      <ResultsSection
        studentId={student.studentId}
        assessments={assessments}
        grades={student.grades}
        published={student.marksheet?.published ?? false}
      />
    </main>
  );
}

function ResultsSection({
  studentId,
  assessments,
  grades,
  published,
}: {
  studentId: string;
  assessments: { id: number; title: string; module: string; deadline: Date }[];
  grades: { assessmentId: number; mark: number }[];
  published: boolean;
}) {
  const marks = new Map(grades.map((grade) => [grade.assessmentId, grade.mark]));

  return (
    <section id="results" aria-labelledby="results-heading" className="space-y-3 border-t pt-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="results-heading" className="text-xl font-semibold">Results</h2>
        <div className="flex items-center gap-3">
          <span
            className={published
              ? "rounded bg-emerald-600 px-2 py-0.5 text-xs font-medium text-white"
              : "rounded bg-muted px-2 py-0.5 text-xs font-medium text-muted-foreground"}
          >
            {published ? "Published" : "Withheld"}
          </span>
          <form action={setMarksheetPublished.bind(null, studentId)}>
            <input type="hidden" name="intent" value={published ? "withhold" : "publish"} />
            <Button type="submit" variant="outline" size="sm">
              {published ? "Withhold marksheet" : "Publish marksheet"}
            </Button>
          </form>
        </div>
      </div>
      {published && (
        <p className="text-sm text-muted-foreground">
          Students can see these results. Withhold the marksheet before changing a mark.
        </p>
      )}
      {assessments.length === 0 ? (
        <p className="text-sm text-muted-foreground">No assessments yet. Create one in Assessments.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b">
              <tr>
                <th scope="col" className="py-2 pr-4">Assessment</th>
                <th scope="col" className="py-2 pr-4">Module</th>
                <th scope="col" className="py-2 pr-4">Deadline (Dhaka time)</th>
                <th scope="col" className="py-2 pr-4">Mark</th>
                <th scope="col" className="py-2">Classification</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {assessments.map((assessment) => {
                const mark = marks.get(assessment.id);
                return (
                  <tr key={assessment.id}>
                    <td className="py-2 pr-4 font-medium">{assessment.title}</td>
                    <td className="py-2 pr-4">{assessment.module}</td>
                    <td className="py-2 pr-4">
                      <time dateTime={assessment.deadline.toISOString()}>
                        {formatRegistryDateTime(assessment.deadline)}
                      </time>
                    </td>
                    <td className="py-2 pr-4">
                      {published ? (
                        mark === undefined ? <span className="text-muted-foreground">Not graded</span> : mark
                      ) : (
                        <GradeForm
                          saveGradeAction={saveGrade.bind(null, studentId, assessment.id)}
                          initialMark={mark === undefined ? "" : String(mark)}
                        />
                      )}
                    </td>
                    <td className="py-2">{mark === undefined ? "—" : classifyMark(mark)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

function FeeSection({
  fee,
  recordPaymentAction,
}: {
  fee: FeeRecord;
  recordPaymentAction: (state: PaymentState, data: FormData) => Promise<PaymentState>;
}) {
  const paid = totalPaid(fee.payments);
  const outstanding = outstandingBalance(fee.amount, fee.payments);
  const overdue = isOverdue(fee.dueDate, outstanding);

  return (
    <div className="space-y-5">
      <dl className="grid max-w-2xl grid-cols-2 gap-4 sm:grid-cols-4">
        <div>
          <dt className="text-sm text-muted-foreground">Assigned fee</dt>
          <dd className="font-medium">{formatFee(fee.amount)}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Paid to date</dt>
          <dd>{formatFee(paid)}</dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Outstanding</dt>
          <dd className={overdue ? "font-semibold text-destructive" : "font-semibold"}>
            {formatFee(outstanding)}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-muted-foreground">Due date</dt>
          <dd className="flex flex-wrap items-center gap-2">
            {formatDateOnly(fee.dueDate)}
            {overdue && (
              <span className="rounded bg-destructive px-2 py-0.5 text-xs font-medium text-white">Overdue</span>
            )}
          </dd>
        </div>
      </dl>

      <div className="space-y-2">
        <h3 className="font-medium">Payment history</h3>
        {fee.payments.length === 0 ? (
          <p className="text-sm text-muted-foreground">No payments recorded yet.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full max-w-2xl text-left text-sm">
              <thead className="border-b">
                <tr>
                  <th scope="col" className="py-2 pr-4">Date</th>
                  <th scope="col" className="py-2 pr-4">Amount</th>
                  <th scope="col" className="py-2">Reference</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {fee.payments.map((payment) => (
                  <tr key={payment.id}>
                    <td className="whitespace-nowrap py-2 pr-4">{formatDateOnly(payment.paidOn)}</td>
                    <td className="py-2 pr-4">{formatFee(payment.amount)}</td>
                    <td className="py-2">{payment.reference}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {outstanding.gt(0) ? (
        <div className="space-y-2">
          <h3 className="font-medium">Record a payment</h3>
          <PaymentForm
            recordPaymentAction={recordPaymentAction}
            today={formatDateOnly(registryToday())}
            outstanding={formatFee(outstanding)}
          />
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">This fee is fully paid.</p>
      )}
    </div>
  );
}
