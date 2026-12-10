"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import {
  demoCookieOptions,
  demoRoleCookie,
  demoStudentCookie,
  requireDemoRole,
} from "../lib/demo-view";
import { getPrisma } from "../lib/prisma";

export async function switchDemoView(formData: FormData) {
  const role = formData.get("role");
  if (role !== "staff" && role !== "student") {
    redirect("/");
  }

  const cookieStore = await cookies();
  cookieStore.set(demoRoleCookie, role, demoCookieOptions);
  redirect(role === "staff" ? "/staff" : "/student");
}

export async function selectDemoStudent(formData: FormData) {
  const cookieStore = await requireDemoRole("student");
  const studentId = formData.get("studentId");
  if (typeof studentId !== "string" || studentId === "") {
    redirect("/student");
  }

  const student = await getPrisma().student.findUnique({
    where: { studentId },
    select: { studentId: true },
  });

  if (student) {
    cookieStore.set(demoStudentCookie, student.studentId, demoCookieOptions);
  }
  redirect("/student");
}
