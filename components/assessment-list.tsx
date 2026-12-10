import Link from "next/link";
import type { DemoRole } from "@/lib/demo-view";
import { getPrisma } from "@/lib/prisma";
import { formatRegistryDateTime } from "@/lib/registry-time";

export async function AssessmentList({ view }: { view: DemoRole }) {
  const assessments = await getPrisma().assessment.findMany({
    orderBy: [{ deadline: "asc" }, { id: "asc" }],
    select: { id: true, title: true, module: true, deadline: true },
  });
  const now = new Date();

  if (assessments.length === 0) {
    return <p className="text-sm text-muted-foreground">No assessments yet.</p>;
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b">
          <tr>
            <th scope="col" className="py-2 pr-4">Title</th>
            <th scope="col" className="py-2 pr-4">Module</th>
            <th scope="col" className="py-2">Deadline (Dhaka time)</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {assessments.map(({ id, title, module, deadline }) => (
            <tr key={id}>
              <td className="py-2 pr-4 font-medium">
                <Link href={`/${view}/assessments/${id}`} className="underline underline-offset-4">{title}</Link>
              </td>
              <td className="py-2 pr-4">{module}</td>
              <td className="py-2">
                <time dateTime={deadline.toISOString()}>{formatRegistryDateTime(deadline)}</time>
                {deadline < now && (
                  <p className="text-xs text-muted-foreground">Past deadline</p>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
