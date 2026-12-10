import "dotenv/config";
import { registryToday } from "../lib/fees";
import { getPrisma } from "../lib/prisma";

const prisma = getPrisma();

async function seedProgramme(name: string, defaultFee: string) {
  const programme = await prisma.programme.upsert({
    where: { name },
    update: {},
    create: { name, defaultFee },
  });
  await prisma.programme.updateMany({
    where: { id: programme.id, defaultFee: null },
    data: { defaultFee },
  });
  return programme;
}

function offsetDate(days: number) {
  const date = registryToday();
  date.setUTCDate(date.getUTCDate() + days);
  return date;
}

function offsetTimestamp(days: number, hourUtc = 12) {
  const date = offsetDate(days);
  date.setUTCHours(hourUtc, 0, 0, 0);
  return date;
}

// A tiny but valid PDF so seeded downloads open instead of failing.
const demoPdf = new TextEncoder().encode(
  "%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n" +
    "2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj\n" +
    "3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 200 200]>>endobj\n" +
    "trailer<</Root 1 0 R>>\n%%EOF\n",
);

type PaymentSeed = { amount: string; paidOnOffset: number; reference: string };
type FeeSeed = { amount: string; dueDateOffset: number; payments: PaymentSeed[] };

async function seedStudent(student: {
  studentId: string;
  fullName: string;
  email: string;
  dateOfBirth: Date;
  programmeId: number;
  academicYear: string;
  fee?: FeeSeed;
}) {
  const { fee: feeSeed, ...studentFields } = student;
  const saved = await prisma.student.upsert({
    where: { studentId: student.studentId },
    update: {},
    create: studentFields,
  });

  if (feeSeed) {
    const fee = await prisma.studentFee.upsert({
      where: { studentId: saved.id },
      update: {},
      create: {
        studentId: saved.id,
        amount: feeSeed.amount,
        dueDate: offsetDate(feeSeed.dueDateOffset),
      },
    });

    // References make the demo payments repeatable: re-running the seed does not
    // duplicate a receipt that is already stored.
    for (const payment of feeSeed.payments) {
      const existing = await prisma.payment.findFirst({
        where: { feeId: fee.id, reference: payment.reference },
        select: { id: true },
      });
      if (!existing) {
        await prisma.payment.create({
          data: {
            feeId: fee.id,
            amount: payment.amount,
            paidOn: offsetDate(payment.paidOnOffset),
            reference: payment.reference,
          },
        });
      }
    }
  }

  return saved;
}

async function seedAssessment(title: string, module: string, deadline: Date) {
  const existing = await prisma.assessment.findFirst({
    where: { title, module },
    select: { id: true },
  });
  if (existing) {
    return existing.id;
  }
  const created = await prisma.assessment.create({
    data: { title, module, deadline },
    select: { id: true },
  });
  return created.id;
}

async function seedSubmission(
  assessmentId: number,
  studentId: number,
  fileName: string,
  submittedAt: Date,
) {
  await prisma.submission.upsert({
    where: { assessmentId_studentId: { assessmentId, studentId } },
    update: {},
    create: {
      assessmentId,
      studentId,
      fileName,
      contentType: "application/pdf",
      content: demoPdf,
      submittedAt,
    },
  });
}

async function seedGrade(assessmentId: number, studentId: number, mark: number) {
  await prisma.grade.upsert({
    where: { assessmentId_studentId: { assessmentId, studentId } },
    update: {},
    create: { assessmentId, studentId, mark },
  });
}

async function seedMarksheet(studentId: number, published: boolean) {
  await prisma.marksheet.upsert({
    where: { studentId },
    update: {},
    create: { studentId, published },
  });
}

async function seed() {
  const computerScience = await seedProgramme("Computer Science", "18000.00");
  const businessStudies = await seedProgramme("Business Studies", "16000.00");

  const students = [
    {
      studentId: "SMS-2026-0001",
      fullName: "Amina Example",
      email: "amina@example.com",
      dateOfBirth: new Date("2005-04-12T00:00:00Z"),
      programmeId: computerScience.id,
      academicYear: "2026-2027",
      fee: {
        amount: "18000.00",
        dueDateOffset: -14,
        payments: [{ amount: "7000.00", paidOnOffset: -5, reference: "RCPT-1001" }],
      },
    },
    {
      studentId: "SMS-2026-0002",
      fullName: "Imran Example",
      email: "imran@example.com",
      dateOfBirth: new Date("2005-09-19T00:00:00Z"),
      programmeId: businessStudies.id,
      academicYear: "2026-2027",
      fee: {
        amount: "16000.00",
        dueDateOffset: -7,
        payments: [{ amount: "16000.00", paidOnOffset: -3, reference: "RCPT-1002" }],
      },
    },
    {
      studentId: "SMS-2026-0003",
      fullName: "Nadia Rahman",
      email: "nadia@example.com",
      dateOfBirth: new Date("2004-11-02T00:00:00Z"),
      programmeId: computerScience.id,
      academicYear: "2026-2027",
      fee: { amount: "18000.00", dueDateOffset: 21, payments: [] },
    },
    {
      studentId: "SMS-2026-0004",
      fullName: "Rafi Chowdhury",
      email: "rafi@example.com",
      dateOfBirth: new Date("2005-02-27T00:00:00Z"),
      programmeId: businessStudies.id,
      academicYear: "2026-2027",
      fee: {
        amount: "16000.00",
        dueDateOffset: 10,
        payments: [{ amount: "5000.00", paidOnOffset: -1, reference: "RCPT-1003" }],
      },
    },
    {
      studentId: "SMS-2026-0005",
      fullName: "Salma Akter",
      email: "salma@example.com",
      dateOfBirth: new Date("2005-07-08T00:00:00Z"),
      programmeId: computerScience.id,
      academicYear: "2026-2027",
    },
  ];

  const studentIds = new Map<string, number>();
  for (const student of students) {
    const saved = await seedStudent(student);
    studentIds.set(student.studentId, saved.id);
  }

  const databaseAssessment = await seedAssessment(
    "Database Design Report",
    "CS301",
    offsetTimestamp(-10),
  );
  const securityAssessment = await seedAssessment(
    "Web Security Coursework",
    "CS305",
    offsetTimestamp(14),
  );
  const analyticsAssessment = await seedAssessment(
    "Business Analytics Brief",
    "BUS210",
    offsetTimestamp(21),
  );

  // One first submission on time and one first submission after the deadline.
  await seedSubmission(
    securityAssessment,
    studentIds.get("SMS-2026-0001")!,
    "amina-web-security.pdf",
    offsetTimestamp(-1, 10),
  );
  await seedSubmission(
    databaseAssessment,
    studentIds.get("SMS-2026-0002")!,
    "imran-database-report.pdf",
    offsetTimestamp(-1, 9),
  );
  await seedSubmission(
    analyticsAssessment,
    studentIds.get("SMS-2026-0004")!,
    "rafi-analytics-brief.pdf",
    offsetTimestamp(-2, 11),
  );

  // Marks cover every classification boundary, plus a 0 that differs from an
  // ungraded assessment and an assessment with no grade at all.
  const grades: [number, string, number][] = [
    [databaseAssessment, "SMS-2026-0001", 0],
    [securityAssessment, "SMS-2026-0001", 72],
    [databaseAssessment, "SMS-2026-0002", 39],
    [securityAssessment, "SMS-2026-0002", 65],
    [analyticsAssessment, "SMS-2026-0002", 40],
    [databaseAssessment, "SMS-2026-0003", 59],
    [securityAssessment, "SMS-2026-0003", 60],
    [analyticsAssessment, "SMS-2026-0003", 69],
    [databaseAssessment, "SMS-2026-0004", 70],
    [analyticsAssessment, "SMS-2026-0004", 100],
    [securityAssessment, "SMS-2026-0005", 41],
  ];
  for (const [assessmentId, studentId, mark] of grades) {
    await seedGrade(assessmentId, studentIds.get(studentId)!, mark);
  }

  await seedMarksheet(studentIds.get("SMS-2026-0001")!, true);
  await seedMarksheet(studentIds.get("SMS-2026-0004")!, true);
  await seedMarksheet(studentIds.get("SMS-2026-0002")!, false);
  await seedMarksheet(studentIds.get("SMS-2026-0003")!, false);
  await seedMarksheet(studentIds.get("SMS-2026-0005")!, false);
}

try {
  await seed();
} finally {
  await prisma.$disconnect();
}
