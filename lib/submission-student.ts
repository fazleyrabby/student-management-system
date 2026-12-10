import { redirect } from "next/navigation";
import { demoStudentCookie, requireDemoRole } from "./demo-view";
import { getPrisma } from "./prisma";

export async function requireSubmissionStudent() {
  const cookieStore = await requireDemoRole("student");
  const studentId = cookieStore.get(demoStudentCookie)?.value;
  if (!studentId) {
    redirect("/student");
  }

  const student = await getPrisma().student.findUnique({
    where: { studentId },
    select: { id: true },
  });
  if (!student) {
    redirect("/student");
  }
  return student;
}
