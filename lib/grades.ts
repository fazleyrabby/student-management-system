export const gradeClassificationThresholds = [
  { minimum: 70, label: "Distinction" },
  { minimum: 60, label: "Merit" },
  { minimum: 40, label: "Pass" },
] as const;

export type Classification = (typeof gradeClassificationThresholds)[number]["label"] | "Fail";

// The highest threshold met decides the classification.
export function classifyMark(mark: number): Classification {
  const match = gradeClassificationThresholds.find((threshold) => mark >= threshold.minimum);
  return match ? match.label : "Fail";
}

export function parseMark(value: string) {
  const trimmed = value.trim();
  if (!/^\d{1,3}$/.test(trimmed)) {
    return null;
  }
  const mark = Number(trimmed);
  return mark >= 0 && mark <= 100 ? mark : null;
}
