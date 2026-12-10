import { cookies } from "next/headers";
import { EnrolmentStatus } from "@/generated/prisma/enums";
import { demoRoleCookie } from "@/lib/demo-view";
import { isOverdue, outstandingBalance, totalPaid } from "@/lib/fees";
import { getPrisma } from "@/lib/prisma";

const unauthorized = () =>
  Response.json({ error: "Staff access required." }, { status: 403 });

export async function GET(request: Request) {
  const cookieStore = await cookies();
  if (cookieStore.get(demoRoleCookie)?.value !== "staff") {
    return unauthorized();
  }

  const { searchParams } = new URL(request.url);
  const query = (searchParams.get("q") ?? "").trim();
  const programmeParam = searchParams.get("programme");
  const statusParam = searchParams.get("status");

  const programmeId = programmeParam ? Number(programmeParam) : undefined;
  if (programmeId !== undefined && (!Number.isInteger(programmeId) || programmeId <= 0)) {
    return Response.json({ error: "Programme must be a positive integer." }, { status: 400 });
  }

  const status = statusParam
    ? Object.values(EnrolmentStatus).find((value) => value === statusParam)
    : undefined;
  if (statusParam && !status) {
    return Response.json(
      { error: `Status must be one of: ${Object.values(EnrolmentStatus).join(", ")}.` },
      { status: 400 },
    );
  }

  // Keep PostgreSQL's pattern characters literal when someone types them in search.
  const matchText = { contains: query.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" as const };
  const students = await getPrisma().student.findMany({
    where: {
      OR: query ? [{ fullName: matchText }, { studentId: matchText }] : undefined,
      programmeId,
      status,
    },
    orderBy: [{ fullName: "asc" }, { studentId: "asc" }],
    select: {
      studentId: true,
      fullName: true,
      email: true,
      academicYear: true,
      status: true,
      programme: { select: { name: true } },
      fee: {
        select: {
          amount: true,
          dueDate: true,
          payments: { select: { amount: true } },
        },
      },
    },
  });

  const body = students.map((student) => {
    let fee = null;
    if (student.fee) {
      const outstanding = outstandingBalance(student.fee.amount, student.fee.payments);
      fee = {
        amount: student.fee.amount.toFixed(2),
        dueDate: student.fee.dueDate.toISOString().slice(0, 10),
        paid: totalPaid(student.fee.payments).toFixed(2),
        outstanding: outstanding.toFixed(2),
        overdue: isOverdue(student.fee.dueDate, outstanding),
      };
    }

    return {
      studentId: student.studentId,
      fullName: student.fullName,
      email: student.email,
      programme: student.programme.name,
      academicYear: student.academicYear,
      status: student.status,
      fee,
    };
  });

  return Response.json(
    { count: body.length, students: body },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
