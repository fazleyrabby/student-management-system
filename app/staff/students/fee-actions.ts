"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import { parseDateOnly } from "@/lib/date-only";
import { requireDemoRole } from "@/lib/demo-view";
import { formatFee, outstandingBalance, parseFeeAmount, registryToday } from "@/lib/fees";
import { getPrisma } from "@/lib/prisma";

export type FeeAssignmentState = { dueDate: string; error?: string };

export async function assignFee(
  studentId: string,
  _previousState: FeeAssignmentState,
  formData: FormData,
): Promise<FeeAssignmentState> {
  await requireDemoRole("staff");
  const value = formData.get("dueDate");
  const dueDateInput = typeof value === "string" ? value : "";
  const dueDate = parseDateOnly(dueDateInput);
  if (!dueDate) {
    return { dueDate: dueDateInput, error: "Choose a valid due date." };
  }

  try {
    const error = await getPrisma().$transaction(async (tx) => {
      const student = await tx.student.findUnique({
        where: { studentId },
        select: {
          id: true,
          fee: { select: { id: true } },
          programme: { select: { defaultFee: true } },
        },
      });
      if (!student) {
        return "This student record is no longer available.";
      }
      if (student.fee) {
        return null;
      }
      if (student.programme.defaultFee === null) {
        return "Set a default fee for this programme before assigning a fee.";
      }
      await tx.studentFee.create({
        data: { studentId: student.id, amount: student.programme.defaultFee, dueDate },
      });
      return null;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    if (error) {
      return { dueDate: dueDateInput, error };
    }
  } catch (error) {
    if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) {
      return { dueDate: dueDateInput, error: "The fee could not be assigned. Refresh the record and try again." };
    }
  }

  const studentPath = `/staff/students/${encodeURIComponent(studentId)}`;
  revalidatePath("/staff");
  revalidatePath(studentPath);
  redirect(`${studentPath}#fees`);
}

export type PaymentErrors = Partial<Record<"amount" | "paidOn" | "reference" | "form", string>>;
export type PaymentState = { amount: string; paidOn: string; reference: string; errors: PaymentErrors };

function readText(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

export async function recordPayment(
  studentId: string,
  _previousState: PaymentState,
  formData: FormData,
): Promise<PaymentState> {
  await requireDemoRole("staff");

  const amountInput = readText(formData, "amount");
  const paidOnInput = readText(formData, "paidOn");
  const reference = readText(formData, "reference");
  const errors: PaymentErrors = {};

  const amount = parseFeeAmount(amountInput);
  if (!amount) {
    errors.amount = "Enter an amount greater than zero with at most two decimal places.";
  }

  const paidOn = parseDateOnly(paidOnInput);
  if (!paidOn) {
    errors.paidOn = "Choose a valid payment date.";
  } else if (paidOn > registryToday()) {
    errors.paidOn = "Payment dates cannot be in the future.";
  }

  if (!reference) {
    errors.reference = "Enter the payment reference.";
  } else if (reference.length > 64) {
    errors.reference = "Use 64 characters or fewer.";
  }

  const state: PaymentState = { amount: amountInput, paidOn: paidOnInput, reference, errors };
  if (Object.keys(errors).length > 0 || !amount || !paidOn || !reference) {
    return state;
  }

  try {
    const error = await writePaymentWithRetry(studentId, amount, paidOn, reference);
    if (error) {
      return { ...state, errors: { form: error } };
    }
  } catch (error) {
    console.error("recordPayment failed", error);
    return {
      ...state,
      errors: { form: "The payment could not be recorded. Refresh the record and try again." },
    };
  }

  const studentPath = `/staff/students/${encodeURIComponent(studentId)}`;
  revalidatePath("/staff");
  revalidatePath(studentPath);
  redirect(`${studentPath}#fees`);
}

function isSerializationFailure(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034";
}

// A serializable transaction re-reads the outstanding balance before inserting,
// so two concurrent payments cannot both pass the "not more than outstanding"
// check. PostgreSQL may abort one transaction with P2034; retry it briefly.
async function writePaymentWithRetry(
  studentId: string,
  amount: Prisma.Decimal,
  paidOn: Date,
  reference: string,
) {
  for (let attempt = 0; ; attempt += 1) {
    try {
      return await writePayment(studentId, amount, paidOn, reference);
    } catch (error) {
      if (isSerializationFailure(error) && attempt < 2) {
        continue;
      }
      throw error;
    }
  }
}

async function writePayment(
  studentId: string,
  amount: Prisma.Decimal,
  paidOn: Date,
  reference: string,
) {
  return getPrisma().$transaction(async (tx) => {
    const fee = await tx.studentFee.findFirst({
      where: { student: { studentId } },
      select: { id: true, amount: true, payments: { select: { amount: true } } },
    });
    if (!fee) {
      return "Assign a fee to this student before recording a payment.";
    }

    const outstanding = outstandingBalance(fee.amount, fee.payments);
    if (outstanding.lte(0)) {
      return "This fee is already fully paid.";
    }
    if (amount.gt(outstanding)) {
      return `The payment cannot be more than the outstanding balance of ${formatFee(outstanding)}.`;
    }

    await tx.payment.create({ data: { feeId: fee.id, amount, paidOn, reference } });
    return null;
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
}
