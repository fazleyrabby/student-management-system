import Link from "next/link";
import { requireDemoRole } from "@/lib/demo-view";
import { getPrisma } from "@/lib/prisma";
import { saveStudent } from "../actions";
import { StudentForm } from "../student-form";

export default async function NewStudentPage() {
  await requireDemoRole("staff");
  const programmes = await getPrisma().programme.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  return (
    <main className="space-y-6">
      <Link href="/staff" className="text-sm underline underline-offset-4">Back to students</Link>
      <h1 className="text-3xl font-semibold tracking-tight">Enrol a student</h1>
      {programmes.length > 0 ? (
        <StudentForm programmes={programmes} saveStudentAction={saveStudent.bind(null, null)} />
      ) : (
        <p>No programmes are available. Add a programme before enrolling a student.</p>
      )}
    </main>
  );
}
