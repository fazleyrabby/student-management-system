"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { GradeState } from "./grade-actions";

export function GradeForm({
  saveGradeAction,
  initialMark,
}: {
  saveGradeAction: (state: GradeState, data: FormData) => Promise<GradeState>;
  initialMark: string;
}) {
  const [state, action, pending] = useActionState(saveGradeAction, { mark: initialMark });

  return (
    <form action={action} className="flex flex-wrap items-center gap-2">
      <Input
        name="mark"
        type="number"
        inputMode="numeric"
        min="0"
        max="100"
        step="1"
        defaultValue={state.mark}
        aria-label="Mark"
        aria-invalid={Boolean(state.error)}
        className="w-20"
        required
      />
      <Button type="submit" variant="outline" size="sm" disabled={pending}>
        {pending ? "Saving…" : "Save mark"}
      </Button>
      {state.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
      {state.saved && !pending && <p role="status" className="text-sm text-muted-foreground">Saved</p>}
    </form>
  );
}
