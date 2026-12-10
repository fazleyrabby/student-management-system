import Link from "next/link";
import { AssessmentList } from "@/components/assessment-list";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { classifyMark } from "@/lib/grades";
import { demoStudentCookie, requireDemoRole } from "../../lib/demo-view";
import { getPrisma } from "../../lib/prisma";
import { selectDemoStudent } from "../demo-actions";

export default async function StudentPage() {
  const cookieStore = await requireDemoRole("student");
  const selectedId = cookieStore.get(demoStudentCookie)?.value;
  const prisma = getPrisma();

  const students = await prisma.student.findMany({
    orderBy: { fullName: "asc" },
    select: { studentId: true, fullName: true },
  });
  const selectedStudent = selectedId
    ? await prisma.student.findUnique({
        where: { studentId: selectedId },
        select: {
          id: true,
          studentId: true,
          fullName: true,
          academicYear: true,
          programme: { select: { name: true } },
        },
      })
    : null;

  const marksheet = selectedStudent
    ? await prisma.marksheet.findUnique({
        where: { studentId: selectedStudent.id },
        select: { published: true },
      })
    : null;
  const publishedResults = selectedStudent && marksheet?.published
    ? await prisma.assessment.findMany({
        orderBy: [{ deadline: "asc" }, { id: "asc" }],
        select: {
          id: true,
          title: true,
          module: true,
          grades: { where: { studentId: selectedStudent.id }, select: { mark: true } },
        },
      })
    : [];

  return (
    <main className="space-y-4">
      <Link href="/" className="text-sm underline underline-offset-4">Switch view</Link>
      <h1 className="text-3xl font-semibold tracking-tight">Student view</h1>
      {students.length === 0 ? (
        <p>No demo students are available.</p>
      ) : (
        <form action={selectDemoStudent} className="space-y-2">
          <Label htmlFor="demoStudent">Demo student</Label>
          <div className="flex flex-wrap items-center gap-2">
            <select
              id="demoStudent"
              name="studentId"
              defaultValue={selectedStudent?.studentId ?? ""}
              required
              className="max-w-full rounded-md border bg-background px-3 py-2 text-sm"
            >
              <option value="" disabled>Choose a student</option>
              {students.map((student) => (
                <option key={student.studentId} value={student.studentId}>
                  {student.fullName} ({student.studentId})
                </option>
              ))}
            </select>
            <Button type="submit">Use this student</Button>
          </div>
        </form>
      )}
      {selectedStudent && (
        <section aria-labelledby="student-name" className="space-y-2 border-t pt-4">
          <h2 id="student-name" className="text-xl font-semibold">{selectedStudent.fullName}</h2>
          <dl>
            <dt>Student ID</dt>
            <dd>{selectedStudent.studentId}</dd>
            <dt>Programme</dt>
            <dd>{selectedStudent.programme.name}</dd>
            <dt>Academic year</dt>
            <dd>{selectedStudent.academicYear}</dd>
          </dl>
        </section>
      )}
      {selectedStudent && (
        <section aria-labelledby="student-assessments-heading" className="space-y-3 border-t pt-4">
          <h2 id="student-assessments-heading" className="text-xl font-semibold">Assessments</h2>
          <AssessmentList view="student" />
        </section>
      )}
      {selectedStudent && (
        <section aria-labelledby="results-heading" className="space-y-3 border-t pt-4">
          <h2 id="results-heading" className="text-xl font-semibold">Results</h2>
          {!marksheet?.published ? (
            <p className="text-sm text-muted-foreground">Results are pending publication.</p>
          ) : publishedResults.length === 0 ? (
            <p className="text-sm text-muted-foreground">No assessments yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b">
                  <tr>
                    <th scope="col" className="py-2 pr-4">Assessment</th>
                    <th scope="col" className="py-2 pr-4">Module</th>
                    <th scope="col" className="py-2 pr-4">Mark</th>
                    <th scope="col" className="py-2">Classification</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {publishedResults.map((assessment) => {
                    const mark = assessment.grades[0]?.mark;
                    return (
                      <tr key={assessment.id}>
                        <td className="py-2 pr-4">{assessment.title}</td>
                        <td className="py-2 pr-4">{assessment.module}</td>
                        <td className="py-2 pr-4">
                          {mark === undefined ? <span className="text-muted-foreground">Not graded</span> : mark}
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
      )}
    </main>
  );
}
