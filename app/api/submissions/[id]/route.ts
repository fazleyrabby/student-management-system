import { cookies } from "next/headers";
import { demoRoleCookie, demoStudentCookie } from "@/lib/demo-view";
import { getPrisma } from "@/lib/prisma";
import { parseSubmissionRouteId } from "@/lib/submission-policy";

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const cookieStore = await cookies();
  const role = cookieStore.get(demoRoleCookie)?.value;
  const studentId = cookieStore.get(demoStudentCookie)?.value;
  if (role !== "staff" && (role !== "student" || !studentId)) {
    return new Response("Submission not found.", { status: 404 });
  }

  const id = parseSubmissionRouteId((await params).id);
  const submission = id === null ? null : await getPrisma().submission.findFirst({
    where: { id, student: role === "student" ? { studentId } : undefined },
    select: { fileName: true, contentType: true, content: true },
  });
  if (!submission) {
    return new Response("Submission not found.", { status: 404 });
  }

  const fallbackName = submission.fileName.replace(/[^A-Za-z0-9. _-]/g, "_");
  const encodedName = encodeURIComponent(submission.fileName).replace(/['()*]/g, (character) =>
    `%${character.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return new Response(Uint8Array.from(submission.content), {
    headers: {
      "Cache-Control": "private, no-store",
      "Content-Disposition": `attachment; filename="${fallbackName}"; filename*=UTF-8''${encodedName}`,
      "Content-Type": submission.contentType,
      "X-Content-Type-Options": "nosniff",
    },
  });
}
