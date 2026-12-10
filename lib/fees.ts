import { Prisma } from "@/generated/prisma/client";
import { registryTimeZone } from "./registry-time";

const registryCalendar = new Intl.DateTimeFormat("en", {
  timeZone: registryTimeZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function registryToday(now = new Date()) {
  const parts = registryCalendar.formatToParts(now);
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return new Date(`${year}-${month}-${day}T00:00:00Z`);
}

export function formatFee(amount: Prisma.Decimal) {
  return `BDT ${amount.toFixed(2)}`;
}

// Money is stored as a fixed-scale decimal, so parse the text as a decimal
// instead of converting through a binary floating-point number.
export function parseFeeAmount(value: string) {
  const trimmed = value.trim();
  if (!/^\d{1,10}(\.\d{1,2})?$/.test(trimmed)) {
    return null;
  }
  const amount = new Prisma.Decimal(trimmed);
  return amount.gt(0) ? amount : null;
}

export function totalPaid(payments: { amount: Prisma.Decimal }[]) {
  return payments.reduce((total, payment) => total.plus(payment.amount), new Prisma.Decimal(0));
}

export function outstandingBalance(amount: Prisma.Decimal, payments: { amount: Prisma.Decimal }[]) {
  const balance = new Prisma.Decimal(amount).minus(totalPaid(payments));
  return balance.gt(0) ? balance : new Prisma.Decimal(0);
}

export function isOverdue(dueDate: Date, outstanding: Prisma.Decimal, today = registryToday()) {
  return dueDate < today && outstanding.gt(0);
}
