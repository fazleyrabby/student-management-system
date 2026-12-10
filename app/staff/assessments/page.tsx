import Link from "next/link";
import { AssessmentList } from "@/components/assessment-list";
import { requireDemoRole } from "@/lib/demo-view";
import { AssessmentForm } from "./assessment-form";

export default async function StaffAssessmentsPage({
  searchParams,
}: {
  searchParams: Promise<{ created?: string | string[] }>;
}) {
  await requireDemoRole("staff");
  const { created } = await searchParams;

  return (
    <main className="space-y-6">
      <Link href="/staff" className="text-sm underline underline-offset-4">Back to Staff view</Link>
      <h1 className="text-3xl font-semibold tracking-tight">Assessments</h1>
      {created === "1" && (
        <p role="status" className="rounded-md border bg-muted px-3 py-2 text-sm">Assessment created.</p>
      )}
      <section aria-labelledby="new-assessment-heading" className="space-y-3">
        <h2 id="new-assessment-heading" className="text-xl font-semibold">New assessment</h2>
        <AssessmentForm />
      </section>
      <section aria-labelledby="assessment-list-heading" className="space-y-3 border-t pt-4">
        <h2 id="assessment-list-heading" className="text-xl font-semibold">Assessment list</h2>
        <AssessmentList view="staff" />
      </section>
    </main>
  );
}
