export function calendarWeek(today: string, sessions: { day: string }[]) {
  const date = new Date(today);
  const monday = date.getUTCDate() - ((date.getUTCDay() + 6) % 7);
  date.setUTCDate(monday);
  return Array.from({ length: 7 }, () => {
    const day = date.toISOString().slice(0, 10);
    date.setUTCDate(date.getUTCDate() + 1);
    return { day, count: day > today ? 0 : sessions.filter(item => item.day === day).length };
  });
}