/** Calendar dates follow the configured business timezone rather than the UTC storage timestamp. */
export function businessDate(date = new Date(), timeZone = "Asia/Kolkata"): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) => parts.find(part => part.type === type)?.value ?? "";
  return `${value("year")}-${value("month")}-${value("day")}`;
}

export function addBusinessCalendarDays(days: number, date = new Date(), timeZone = "Asia/Kolkata"): string {
  if (!Number.isInteger(days)) throw new Error("Calendar-day offset must be an integer.");
  const utcDate = new Date(`${businessDate(date, timeZone)}T00:00:00.000Z`);
  utcDate.setUTCDate(utcDate.getUTCDate() + days);
  return utcDate.toISOString().slice(0, 10);
}
