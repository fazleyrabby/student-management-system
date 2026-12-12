"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { classifyMark } from "@/lib/grades";
import { formatRegistryDateTime } from "@/lib/registry-time";
import type { GradeState } from "./grade-actions";

export type GradeRow = {
  id: number;
  title: string;
  module: string;
  deadline: Date;
  mark?: number;
};

export function GradeForm({
  rows,
  published,
  saveGradesAction,
}: {
  rows: GradeRow[];
  published: boolean;
  saveGradesAction: (state: GradeState, data: FormData) => Promise<GradeState>;
}) {
  const [state, action, pending] = useActionState(saveGradesAction, {});
  const [draft, setDraft] = useState<Record<number, string>>({});

  const table = (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="border-b">
          <tr>
            <th scope="col" className="py-2 pr-4">Assessment</th>
            <th scope="col" className="py-2 pr-4">Module</th>
            <th scope="col" className="py-2 pr-4">Deadline (Dhaka time)</th>
            <th scope="col" className="py-2 pr-4">Mark</th>
            <th scope="col" className="py-2">Classification</th>
          </tr>
        </thead>
        <tbody className="divide-y">
          {rows.map(({ id, title, module, deadline, mark }) => {
            const fieldError = state.fieldErrors?.[id];
            const errorId = `mark-error-${id}`;
            return (
              <tr key={id}>
                <th scope="row" className="py-2 pr-4 font-medium">{title}</th>
                <td className="py-2 pr-4">{module}</td>
                <td className="py-2 pr-4">
                  <time dateTime={deadline.toISOString()}>{formatRegistryDateTime(deadline)}</time>
                </td>
                <td className="py-2 pr-4">
                  {published ? (
                    mark ?? <span className="text-muted-foreground">Not graded</span>
                  ) : (
                    <>
                      <Input
                        name={`mark-${id}`}
                        inputMode="numeric"
                        value={draft[id] ?? state.values?.[id] ?? (mark === undefined ? "" : String(mark))}
                        onChange={(event) => {
                          const value = event.target.value;
                          setDraft((previous) => ({ ...previous, [id]: value }));
                        }}
                        aria-label={`Mark for ${title} (${module})`}
                        aria-invalid={Boolean(fieldError)}
                        aria-describedby={fieldError ? errorId : undefined}
                        className="w-20"
                      />
                      {fieldError && <p id={errorId} className="text-sm text-destructive">{fieldError}</p>}
                    </>
                  )}
                </td>
                <td className="py-2">{mark === undefined ? "—" : classifyMark(mark)}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  if (published) return table;
  return (
    <form action={action} className="space-y-3">
      {table}
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="sm" disabled={pending}>
          {pending ? "Saving…" : "Save all marks"}
        </Button>
        {!pending && state.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
        {!pending && state.message && <p role="status" className="text-sm text-muted-foreground">{state.message}</p>}
      </div>
    </form>
  );
}
