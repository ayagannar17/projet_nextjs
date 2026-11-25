export const userStatuses = ["active", "suspended"] as const;

export type UserStatus = (typeof userStatuses)[number];

export function isUserStatus(value: unknown): value is UserStatus {
  return (
    typeof value === "string" &&
    userStatuses.some((status) => status === value)
  );
}
