const timeZone = "Europe/Berlin";
const dates = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone });
const times = new Intl.DateTimeFormat("en-GB", { timeStyle: "short", timeZone });

export const sessionDate = (iso: string) => dates.format(new Date(iso));
export const sessionTime = (iso: string) => times.format(new Date(iso));

export function sessionDuration(start: string, end: string) {
  const minutes = (Date.parse(end) - Date.parse(start)) / 60_000;
  return minutes < 1 ? "<1 min" : Math.round(minutes) + " min";
}

const berlinDay = new Intl.DateTimeFormat("sv-SE", { timeZone });
const weekDate = new Intl.DateTimeFormat("en-GB", { timeZone: "UTC", day: "numeric", month: "short", year: "numeric" });

export function sessionWeek(iso: string) {
  const monday = new Date(berlinDay.format(new Date(iso)));
  monday.setUTCDate(monday.getUTCDate() - (monday.getUTCDay() || 7) + 1);
  return weekDate.format(monday);
}
