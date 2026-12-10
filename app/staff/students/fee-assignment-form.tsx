"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { FeeAssignmentState } from "./fee-actions";

export function FeeAssignmentForm({
  assignFeeAction,
}: {
  assignFeeAction: (state: FeeAssignmentState, data: FormData) => Promise<FeeAssignmentState>;
}) {
  const [state, action, pending] = useActionState(assignFeeAction, { dueDate: "" });

  return (
    <form action={action} className="space-y-3">
      <div className="max-w-xs space-y-2">
        <Label htmlFor="fee-due-date">Due date</Label>
        <Input id="fee-due-date" name="dueDate" type="date" defaultValue={state.dueDate} required />
      </div>
      {state.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
      <Button type="submit" disabled={pending}>{pending ? "Assigning…" : "Assign fee"}</Button>
    </form>
  );
}
