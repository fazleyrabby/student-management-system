"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createAssessment, type AssessmentFormState } from "./actions";

const initialState: AssessmentFormState = {
  values: { title: "", module: "", deadline: "" },
  errors: {},
};

const fields = [
  { name: "title", label: "Title", type: "text", maxLength: 120 },
  { name: "module", label: "Module", type: "text", maxLength: 120 },
  { name: "deadline", label: "Submission deadline (Dhaka time)", type: "datetime-local" },
] as const;

export function AssessmentForm() {
  const [state, action, pending] = useActionState(createAssessment, initialState);

  return (
    <form action={action} className="max-w-xl space-y-4">
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map(({ name, label, ...inputProps }) => (
          <div key={name} className="space-y-2">
            <Label htmlFor={name}>{label}</Label>
            <Input
              {...inputProps}
              id={name}
              name={name}
              defaultValue={state.values[name]}
              required
              aria-invalid={Boolean(state.errors[name])}
              aria-describedby={state.errors[name] ? `${name}-error` : undefined}
            />
            {state.errors[name] && (
              <p id={`${name}-error`} role="alert" className="text-sm text-destructive">{state.errors[name]}</p>
            )}
          </div>
        ))}
      </div>
      {state.errors.form && <p role="alert" className="text-sm text-destructive">{state.errors.form}</p>}
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : "Create assessment"}
      </Button>
    </form>
  );
}
