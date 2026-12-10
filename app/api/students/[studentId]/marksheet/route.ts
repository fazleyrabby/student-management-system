import { cookies } from "next/headers";
import { demoRoleCookie, demoStudentCookie } from "@/lib/demo-view";
import { classifyMark } from "@/lib/grades";
import { getPrisma } from "@/lib/prisma";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ studentId: string }> },
) {
  const cookieStore = await cookies();
  const role = cookieStore.get(demoRoleCookie)?.value;
  const selectedStudentId = cookieStore.get(demoStudentCookie)?.value;
  if (role !== "staff" && role !== "student") {
    return new Response("Student not found.", { status: 404 });
  }

  const { studentId } = await params;
  // A Student may only read their own selected identity; do not reveal that
  // another student exists at this URL.
  if (role === "student" && selectedStudentId !== studentId) {
    return new Response("Student not found.", { status: 404 });
  }

  const prisma = getPrisma();
  const student = await prisma.student.findUnique({
    where: { studentId },
    select: { id: true, studentId: true, fullName: true, marksheet: { select: { published: true } } },
  });
  if (!student) {
    return new Response("Student not found.", { status: 404 });
  }

  const published = student.marksheet?.published ?? false;
  // Staff need the withheld marks to enter and check grades; students do not
  // receive any result data until publication.
  if (role === "student" && !published) {
    return Response.json(
      { error: "Results are pending publication." },
      { status: 403, headers: { "Cache-Control": "private, no-store" } },
    );
  }

  const assessments = await prisma.assessment.findMany({
    orderBy: [{ deadline: "asc" }, { id: "asc" }],
    select: {
      id: true,
      title: true,
      module: true,
      deadline: true,
      grades: { where: { studentId: student.id }, select: { mark: true } },
    },
  });

  return Response.json(
    {
      studentId: student.studentId,
      fullName: student.fullName,
      published,
      results: assessments.map((assessment) => {
        const mark = assessment.grades[0]?.mark ?? null;
        return {
          assessmentId: assessment.id,
          title: assessment.title,
          module: assessment.module,
          deadline: assessment.deadline.toISOString(),
          mark,
          classification: mark === null ? null : classifyMark(mark),
        };
      }),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
