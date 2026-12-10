import Form from "next/form";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EnrolmentStatus } from "@/generated/prisma/enums";
import { formatDateOnly } from "@/lib/date-only";
import { formatFee, outstandingBalance, registryToday } from "@/lib/fees";
import { enrolmentStatusLabels } from "@/lib/student-enrolment";
import { requireDemoRole } from "../../lib/demo-view";
import { getPrisma } from "../../lib/prisma";

const filterSelectClassName = "min-h-8 w-full rounded-md border border-input bg-background px-2 text-sm";

export default async function StaffPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireDemoRole("staff");
  const { q, programme, status, created, updated } = await searchParams;
  const query = typeof q === "string" ? q.trim() : "";
  const statusFilter = Object.values(EnrolmentStatus).find((value) => value === status);

  const prisma = getPrisma();
  const [programmes, fees] = await Promise.all([
    prisma.programme.findMany({
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.studentFee.findMany({
      where: { dueDate: { lt: registryToday() } },
      orderBy: [{ dueDate: "asc" }, { id: "asc" }],
      select: {
        id: true, amount: true, dueDate: true,
        payments: { select: { amount: true } },
        student: { select: { studentId: true, fullName: true } },
      },
    }),
  ]);
  // A fee is overdue only while money is still owed, so compare the outstanding
  // balance rather than the original amount.
  const overdueFees = fees
    .map((fee) => ({ ...fee, outstanding: outstandingBalance(fee.amount, fee.payments) }))
    .filter((fee) => fee.outstanding.gt(0));
  const programmeId = programmes.find((item) => String(item.id) === programme)?.id;
  const hasFilters = Boolean(query || programmeId || statusFilter);
  // Keep PostgreSQL's pattern characters literal when someone types them in search.
  const matchText = { contains: query.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" as const };
  const students = await prisma.student.findMany({
    where: {
      OR: query ? [{ fullName: matchText }, { studentId: matchText }] : undefined,
      programmeId,
      status: statusFilter,
    },
    orderBy: [{ fullName: "asc" }, { studentId: "asc" }],
    select: { studentId: true, fullName: true, status: true, programme: { select: { name: true } } },
  });
  const savedStudent = students.find((student) => student.studentId === (updated ?? created));

  return (
    <main className="space-y-4">
      <Link href="/" className="text-sm underline underline-offset-4">Switch view</Link>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">Staff view</h1>
        <Button asChild variant="outline"><Link href="/staff/assessments">Assessments</Link></Button>
      </div>
      <section aria-labelledby="overdue-heading" className="space-y-2 border-b pb-4">
        <h2 id="overdue-heading" className="text-xl font-semibold">Overdue fees</h2>
        {overdueFees.length === 0 ? (
          <p className="text-sm text-muted-foreground">No overdue fees.</p>
        ) : (
          <ul className="divide-y text-sm">
            {overdueFees.map(({ id, outstanding, dueDate, student }) => (
              <li key={id} className="flex flex-wrap justify-between gap-x-3 gap-y-1 py-2">
                <Link href={`/staff/students/${encodeURIComponent(student.studentId)}#fees`} className="font-medium underline underline-offset-4">
                  {student.fullName} ({student.studentId})
                </Link>
                <span className="text-destructive">{formatFee(outstanding)} outstanding · Due {formatDateOnly(dueDate)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl font-semibold">Students</h2>
        <Button asChild>
          <Link href="/staff/students/new">Enrol a student</Link>
        </Button>
      </div>
      {savedStudent && (
        <p role="status" className="rounded-md border bg-muted px-3 py-2 text-sm">
          {updated ? "Updated" : "Created"} {savedStudent.fullName} ({savedStudent.studentId}).
        </p>
      )}
      <Form action="/staff" aria-label="Filter students">
        <fieldset key={JSON.stringify([query, programmeId, statusFilter])} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="search-students">Name or student ID</Label>
            <Input id="search-students" name="q" type="search" defaultValue={query} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="filter-programme">Programme</Label>
            <select id="filter-programme" name="programme" defaultValue={programmeId ?? ""} className={filterSelectClassName}>
              <option value="">All programmes</option>
              {programmes.map((item) => (
                <option key={item.id} value={item.id}>{item.name}</option>
              ))}
            </select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="filter-status">Enrolment status</Label>
            <select id="filter-status" name="status" defaultValue={statusFilter ?? ""} className={filterSelectClassName}>
              <option value="">All statuses</option>
              {Object.entries(enrolmentStatusLabels).map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </div>
        </fieldset>
        <div className="mt-3 flex items-center gap-3">
          <Button type="submit" variant="outline">Apply filters</Button>
          {hasFilters && <Link href="/staff" className="text-sm underline underline-offset-4">Clear filters</Link>}
        </div>
      </Form>
      {students.length === 0 ? (
        <p>{hasFilters ? "No students match your filters." : "No students yet."}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b">
              <tr>
                <th scope="col" className="py-2 pr-4">Student ID</th>
                <th scope="col" className="py-2 pr-4">Name</th>
                <th scope="col" className="py-2 pr-4">Programme</th>
                <th scope="col" className="py-2">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {students.map((student) => (
                <tr key={student.studentId}>
                  <td className="whitespace-nowrap py-2 pr-4">{student.studentId}</td>
                  <td className="py-2 pr-4">
                    <Link
                      href={`/staff/students/${encodeURIComponent(student.studentId)}`}
                      className="font-medium underline underline-offset-4"
                    >
                      {student.fullName}
                    </Link>
                  </td>
                  <td className="py-2 pr-4">{student.programme.name}</td>
                  <td className="py-2">{enrolmentStatusLabels[student.status]}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
