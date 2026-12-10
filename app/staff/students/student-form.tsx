"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { enrolmentStatusLabels, type StudentFormState, type StudentFormValues } from "@/lib/student-enrolment";

const emptyValues: StudentFormValues = {
  fullName: "",
  email: "",
  dateOfBirth: "",
  programmeId: "",
  academicYear: "",
  status: "ENROLLED",
};

const textFields = [
  { name: "fullName", label: "Full name", type: "text", maxLength: 120 },
  { name: "email", label: "Email", type: "email", maxLength: 254 },
  { name: "dateOfBirth", label: "Date of birth", type: "date" },
  { name: "academicYear", label: "Academic year", type: "text", placeholder: "2026-2027" },
] as const;

const selectClassName = "min-h-9 w-full rounded-md border border-input bg-background px-3 text-sm aria-invalid:border-destructive";

function FieldError({ field, message }: { field: string; message?: string }) {
  return message ? <p id={`${field}-error`} className="text-sm text-destructive">{message}</p> : null;
}

export function StudentForm({
  programmes,
  initialValues = emptyValues,
  saveStudentAction,
}: {
  programmes: { id: number; name: string }[];
  initialValues?: StudentFormValues;
  saveStudentAction: (state: StudentFormState, data: FormData) => Promise<StudentFormState>;
}) {
  const [state, formAction, pending] = useActionState(saveStudentAction, {
    values: initialValues,
    errors: {},
  });
  const hasErrors = Object.keys(state.errors).length > 0;

  return (
    <form action={formAction} className="max-w-xl space-y-5">
      {hasErrors && <p role="alert" className="text-sm text-destructive">Check the fields below.</p>}
      {state.message && <p role="alert" className="text-sm text-destructive">{state.message}</p>}

      <div className="grid gap-4 sm:grid-cols-2">
        {textFields.map(({ name, label, ...inputProps }) => (
          <div key={name} className="space-y-2">
            <Label htmlFor={name}>{label}</Label>
            <Input
              {...inputProps}
              id={name}
              name={name}
              required
              defaultValue={state.values[name]}
              aria-invalid={Boolean(state.errors[name])}
              aria-describedby={state.errors[name] ? `${name}-error` : undefined}
            />
            <FieldError field={name} message={state.errors[name]} />
          </div>
        ))}

        <div className="space-y-2">
          <Label htmlFor="programmeId">Programme</Label>
          <select
            key={state.values.programmeId}
            id="programmeId"
            name="programmeId"
            className={selectClassName}
            defaultValue={state.values.programmeId}
            required
            aria-invalid={Boolean(state.errors.programmeId)}
            aria-describedby={state.errors.programmeId ? "programmeId-error" : undefined}
          >
            <option value="" disabled>Choose a programme</option>
            {programmes.map((programme) => (
              <option key={programme.id} value={programme.id}>{programme.name}</option>
            ))}
          </select>
          <FieldError field="programmeId" message={state.errors.programmeId} />
        </div>

        <div className="space-y-2">
          <Label htmlFor="status">Enrolment status</Label>
          <select
            key={state.values.status}
            id="status"
            name="status"
            className={selectClassName}
            defaultValue={state.values.status}
            required
            aria-invalid={Boolean(state.errors.status)}
            aria-describedby={state.errors.status ? "status-error" : undefined}
          >
            {Object.entries(enrolmentStatusLabels).map(([value, label]) => (
              <option key={value} value={value}>{label}</option>
            ))}
          </select>
          <FieldError field="status" message={state.errors.status} />
        </div>
      </div>

      <Button type="submit" disabled={pending}>{pending ? "Saving…" : "Save student"}</Button>
    </form>
  );
}
