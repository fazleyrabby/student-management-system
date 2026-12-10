import { connection } from "next/server";
import { Button } from "@/components/ui/button";
import { getPrisma } from "../lib/prisma";
import { switchDemoView } from "./demo-actions";

export default async function HomePage() {
  await connection();
  const programmes = await getPrisma().programme.findMany({
    orderBy: { name: "asc" },
    select: { id: true, name: true },
  });

  return (
    <main className="space-y-8">
      <div className="space-y-4">
        <h1 className="text-3xl font-semibold tracking-tight">Student Registry</h1>
        <form action={switchDemoView} aria-label="Select a demo view" className="flex flex-wrap gap-2">
          <Button type="submit" name="role" value="staff">Staff view</Button>
          <Button type="submit" name="role" value="student" variant="outline">Student view</Button>
        </form>
      </div>
      <section className="space-y-2" aria-labelledby="programmes-heading">
        <h2 id="programmes-heading" className="text-xl font-semibold">Programmes</h2>
        {programmes.length === 0 ? (
          <p>No programmes yet.</p>
        ) : (
          <ul className="list-disc pl-5">
            {programmes.map((programme) => (
              <li key={programme.id}>{programme.name}</li>
            ))}
          </ul>
        )}
      </section>
    </main>
  );
}
