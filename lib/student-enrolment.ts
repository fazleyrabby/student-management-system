import type { EnrolmentStatus } from "@/generated/prisma/enums";

export const enrolmentStatusLabels: Record<EnrolmentStatus, string> = {
  ENROLLED: "Enrolled",
  DEFERRED: "Deferred",
  WITHDRAWN: "Withdrawn",
  COMPLETED: "Completed",
};

export type StudentFormValues = {
  fullName: string;
  email: string;
  dateOfBirth: string;
  programmeId: string;
  academicYear: string;
  status: string;
};

export type StudentFormState = {
  values: StudentFormValues;
  errors: Partial<Record<keyof StudentFormValues, string>>;
  message?: string;
};
