export const DEMO_TODAY = "2026-12-04";
export const DEMO_PASSWORD = "ingenova-demo";

export function isDemoMode(): boolean {
  return process.env.DEMO_MODE !== "false";
}

export function appToday(): string {
  const override = process.env.APP_TODAY;
  if (override && /^\d{4}-\d{2}-\d{2}$/.test(override)) return override;
  if (isDemoMode()) return DEMO_TODAY;
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Paris" }).format(new Date());
}

export function appNowIso(): string {
  if (!isDemoMode() && !process.env.APP_TODAY) return new Date().toISOString();
  return `${appToday()}T${new Date().toISOString().slice(11)}`;
}
