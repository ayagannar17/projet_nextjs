export const complaintCategories = [
  "Problème avec une annonce",
  "Comportement d’un membre",
  "Problème technique",
  "Autre",
] as const;

export type ComplaintCategory = (typeof complaintCategories)[number];

export const complaintStatuses = [
  "received",
  "in_review",
  "resolved",
] as const;

export type ComplaintStatus = (typeof complaintStatuses)[number];

export function isComplaintCategory(
  value: unknown,
): value is ComplaintCategory {
  return (
    typeof value === "string" &&
    complaintCategories.some((category) => category === value)
  );
}

export function isComplaintStatus(value: unknown): value is ComplaintStatus {
  return (
    typeof value === "string" &&
    complaintStatuses.some((status) => status === value)
  );
}
