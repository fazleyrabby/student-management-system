import { parseDateOnly } from "./date-only";

export const registryTimeZone = "Asia/Dhaka";

const offsetFormatter = new Intl.DateTimeFormat("en", {
  timeZone: registryTimeZone,
  timeZoneName: "longOffset",
});

const deadlineFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: registryTimeZone,
  dateStyle: "medium",
  timeStyle: "short",
});

function getRegistryOffset(date: Date) {
  return offsetFormatter.formatToParts(date).find((part) => part.type === "timeZoneName")?.value;
}

export function parseRegistryDateTime(value: string) {
  if (
    !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):[0-5]\d$/.test(value) ||
    !parseDateOnly(value.slice(0, 10))
  ) {
    return null;
  }

  // Interpret the wall-clock time in the registry zone, then store the resulting instant.
  const offset = getRegistryOffset(new Date(`${value}:00Z`));
  const suffix = offset === "GMT" ? "Z" : offset?.slice(3);
  const date = new Date(`${value}:00${suffix}`);
  if (Number.isNaN(date.getTime()) || getRegistryOffset(date) !== offset) {
    return null;
  }
  return date;
}

export function formatRegistryDateTime(date: Date) {
  return deadlineFormatter.format(date);
}
