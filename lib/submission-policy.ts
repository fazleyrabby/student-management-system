export const maxSubmissionBytes = 5 * 1024 * 1024;

export function parseSubmissionRouteId(value: string) {
  const id = Number(value);
  return /^\d+$/.test(value) && id > 0 && id <= 2_147_483_647 ? id : null;
}

export function isLateSubmission(submittedAt: Date, deadline: Date) {
  return submittedAt > deadline;
}
