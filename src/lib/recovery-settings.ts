export const RECOVERY_SETTINGS_SINGLETON_ID = "default";

export function adjustDebtorStudentsCount(currentCount: number, deltaRecovered: number) {
  return Math.max(0, currentCount - deltaRecovered);
}
