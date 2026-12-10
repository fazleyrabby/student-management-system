"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { maxSubmissionBytes } from "@/lib/submission-policy";
import { submitAssessment } from "./actions";

export function SubmissionForm({ assessmentId, replacing }: { assessmentId: number; replacing: boolean }) {
  const [state, action, pending] = useActionState(submitAssessment.bind(null, assessmentId), {});

  return (
    <form action={action} className="max-w-md space-y-3">
      <div className="space-y-2">
        <Label htmlFor="submission-file">Submission file</Label>
        <Input
          type="file"
          id="submission-file"
          name="submission"
          accept=".pdf,.docx"
          required
          className="h-auto min-h-9"
          aria-describedby={state.error ? "submission-hint submission-error" : "submission-hint"}
          onChange={(event) => {
            const input = event.currentTarget;
            const size = input.files?.[0]?.size ?? 0;
            input.setCustomValidity(size > maxSubmissionBytes ? "Choose a file of 5 MB or less." : "");
          }}
        />
        <p id="submission-hint" className="text-sm text-muted-foreground">PDF or DOCX, up to 5 MB.</p>
        {state.error && (
          <p id="submission-error" role="alert" className="text-sm text-destructive">{state.error}</p>
        )}
      </div>
      <Button type="submit" disabled={pending}>
        {pending ? "Saving…" : replacing ? "Replace submission" : "Submit file"}
      </Button>
    </form>
  );
}
