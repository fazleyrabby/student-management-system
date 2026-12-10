"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import { EnrolmentStatus } from "@/generated/prisma/enums";
import { parseDateOnly } from "@/lib/date-only";
import { requireDemoRole } from "@/lib/demo-view";
import { getPrisma } from "@/lib/prisma";
import type { StudentFormState } from "@/lib/student-enrolment";

function readField(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function saveStudent(
  studentId: string | null,
  _previousState: StudentFormState,
  formData: FormData,
): Promise<StudentFormState> {
  await requireDemoRole("staff");

  const values = {
    fullName: readField(formData, "fullName"),
    email: readField(formData, "email"),
    dateOfBirth: readField(formData, "dateOfBirth"),
    programmeId: readField(formData, "programmeId"),
    academicYear: readField(formData, "academicYear"),
    status: readField(formData, "status"),
  };
  const errors: StudentFormState["errors"] = {};

  if (!values.fullName || values.fullName.length > 120) {
    errors.fullName = "Enter a full name of up to 120 characters.";
  }
  if (values.email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) {
    errors.email = "Enter a valid email address.";
  }

  const dateOfBirth = parseDateOnly(values.dateOfBirth);
  if (!dateOfBirth || dateOfBirth > new Date()) {
    errors.dateOfBirth = "Enter a valid date of birth that is today or earlier.";
  }

  const programmeId = Number(values.programmeId);
  if (!/^\d+$/.test(values.programmeId) || programmeId < 1 || programmeId > 2_147_483_647) {
    errors.programmeId = "Choose a programme.";
  }

  const year = values.academicYear.match(/^([1-9]\d{3})-([1-9]\d{3})$/);
  if (!year || Number(year[2]) !== Number(year[1]) + 1) {
    errors.academicYear = "Enter consecutive years in YYYY-YYYY format, for example 2026-2027.";
  }

  const status = Object.values(EnrolmentStatus).find((value) => value === values.status);
  if (!status) {
    errors.status = "Choose an enrolment status.";
  }

  if (Object.keys(errors).length > 0 || !year || !status || !dateOfBirth) {
    return { values, errors };
  }

  const data = {
    fullName: values.fullName,
    email: values.email,
    dateOfBirth,
    programmeId,
    academicYear: values.academicYear,
    status,
  };
  let savedId: string;
  try {
    const prisma = getPrisma();
    if (studentId === null) {
      // The public ID uses the number reserved for the internal row ID.
      const [studentNumber] = await prisma.$queryRaw<{ id: number }[]>`
        SELECT nextval(pg_get_serial_sequence('"Student"', 'id'))::integer AS id
      `;
      savedId = `SMS-${year[1]}-${String(studentNumber.id).padStart(4, "0")}`;
      await prisma.student.create({
        data: { ...data, id: studentNumber.id, studentId: savedId },
      });
    } else {
      await prisma.student.update({ where: { studentId }, data });
      savedId = studentId;
    }
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError) {
      if (error.code === "P2003") {
        return { values, errors: { programmeId: "That programme is unavailable. Choose another." } };
      }
      if (error.code === "P2025") {
        return { values, errors: {}, message: "This student record is no longer available." };
      }
    }
    console.error("Student save failed.", error instanceof Error ? error.name : typeof error);
    return { values, errors: {}, message: "The student could not be saved. Please try again." };
  }

  revalidatePath("/staff");
  const result = studentId === null ? "created" : "updated";
  redirect(`/staff?${result}=${encodeURIComponent(savedId)}`);
}
