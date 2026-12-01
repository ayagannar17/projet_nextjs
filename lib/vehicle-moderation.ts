export const vehicleModerationStatuses = [
  "pending",
  "visible",
  "hidden",
] as const;

export type VehicleModerationStatus =
  (typeof vehicleModerationStatuses)[number];

export function isVehicleModerationStatus(
  value: unknown,
): value is VehicleModerationStatus {
  return (
    typeof value === "string" &&
    vehicleModerationStatuses.some((status) => status === value)
  );
}
