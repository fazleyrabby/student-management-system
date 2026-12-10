"use client";

import { useActionState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { PaymentState } from "./fee-actions";

function FieldError({ field, message }: { field: string; message?: string }) {
  return message ? <p id={`${field}-error`} className="text-sm text-destructive">{message}</p> : null;
}

export function PaymentForm({
  recordPaymentAction,
  today,
  outstanding,
}: {
  recordPaymentAction: (state: PaymentState, data: FormData) => Promise<PaymentState>;
  today: string;
  outstanding: string;
}) {
  const [state, action, pending] = useActionState(recordPaymentAction, {
    amount: "",
    paidOn: today,
    reference: "",
    errors: {},
  });

  return (
    <form action={action} className="max-w-xl space-y-4">
      <p className="text-sm text-muted-foreground">Outstanding balance: {outstanding}</p>
      {state.errors.form && <p role="alert" className="text-sm text-destructive">{state.errors.form}</p>}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="space-y-2">
          <Label htmlFor="payment-amount">Amount</Label>
          <Input
            id="payment-amount"
            name="amount"
            type="number"
            inputMode="decimal"
            step="0.01"
            min="0.01"
            placeholder="0.00"
            defaultValue={state.amount}
            required
            aria-invalid={Boolean(state.errors.amount)}
            aria-describedby={state.errors.amount ? "payment-amount-error" : undefined}
          />
          <FieldError field="payment-amount" message={state.errors.amount} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="payment-date">Payment date</Label>
          <Input
            id="payment-date"
            name="paidOn"
            type="date"
            max={today}
            defaultValue={state.paidOn}
            required
            aria-invalid={Boolean(state.errors.paidOn)}
            aria-describedby={state.errors.paidOn ? "payment-date-error" : undefined}
          />
          <FieldError field="payment-date" message={state.errors.paidOn} />
        </div>
        <div className="space-y-2">
          <Label htmlFor="payment-reference">Reference</Label>
          <Input
            id="payment-reference"
            name="reference"
            type="text"
            maxLength={64}
            placeholder="RCPT-1001"
            defaultValue={state.reference}
            required
            aria-invalid={Boolean(state.errors.reference)}
            aria-describedby={state.errors.reference ? "payment-reference-error" : undefined}
          />
          <FieldError field="payment-reference" message={state.errors.reference} />
        </div>
      </div>
      <Button type="submit" disabled={pending}>{pending ? "Recording…" : "Record payment"}</Button>
    </form>
  );
}
