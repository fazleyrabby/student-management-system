"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireDemoRole } from "@/lib/demo-view";
import { getPrisma } from "@/lib/prisma";
import { parseRegistryDateTime } from "@/lib/registry-time";

export type AssessmentFormState = {
  values: { title: string; module: string; deadline: string };
  errors: Partial<Record<"title" | "module" | "deadline" | "form", string>>;
};

function readText(formData: FormData, field: string) {
  const value = formData.get(field);
  return typeof value === "string" ? value.trim() : "";
}

export async function createAssessment(
  _previousState: AssessmentFormState,
  formData: FormData,
): Promise<AssessmentFormState> {
  await requireDemoRole("staff");

  const values = {
    title: readText(formData, "title"),
    module: readText(formData, "module"),
    deadline: readText(formData, "deadline"),
  };
  const errors: AssessmentFormState["errors"] = {};
  if (!values.title || values.title.length > 120) {
    errors.title = "Enter a title of up to 120 characters.";
  }
  if (!values.module || values.module.length > 120) {
    errors.module = "Enter a module of up to 120 characters.";
  }
  const deadline = parseRegistryDateTime(values.deadline);
  if (!deadline) {
    errors.deadline = "Enter a valid submission date and time.";
  }
  if (!deadline || Object.keys(errors).length > 0) {
    return { values, errors };
  }

  try {
    await getPrisma().assessment.create({
      data: { title: values.title, module: values.module, deadline },
    });
  } catch (error) {
    console.error("Assessment creation failed.", error instanceof Error ? error.name : typeof error);
    return { values, errors: { form: "The assessment could not be saved. Please try again." } };
  }

  revalidatePath("/staff/assessments");
  revalidatePath("/student");
  redirect("/staff/assessments?created=1");
}
