type Counts = { input: number; output: number; cached: number | null };
export type Row = Counts & { day: string; calls?: number; durations?: number[]; operation: string; provider: string; model: string };

export function total(rows: Counts[]) {
  return rows.reduce<Counts>((a, b) => ({
    input: a.input + b.input,
    output: a.output + b.output,
    cached: b.cached === null ? a.cached : (a.cached ?? 0) + b.cached,
  }), { input: 0, output: 0, cached: null });
}

export function summarize(rows: Row[], today: string, period: number, byProvider: boolean) {
  const dates = Array.from({ length: period }, (_, i) => {
    const date = new Date(today);
    date.setUTCDate(date.getUTCDate() + i + 1 - period);
    return date.toISOString().slice(0, 10);
  });
  const selected = rows.filter(row => row.day >= dates[0]! && row.day <= today);
  const daily = Map.groupBy(selected, row => row.day);
  const days = dates.map(day => ({ day, ...total(daily.get(day) ?? []) }));
  const provider = (row: Row) => row.model.startsWith(row.provider + "/") ? row.model : row.provider + " · " + row.model;
  const operation = (row: Row) => row.operation;
  function groups(items: Row[], key: (row: Row) => string) {
    return Array.from(Map.groupBy(items, key), ([label, entries]) => ({ label, entries, ...total(entries) }))
      .sort((a, b) => b.input + b.output - a.input - a.output || a.label.localeCompare(b.label));
  }
  function performance(group: ReturnType<typeof groups>[number]) {
    const times = group.entries.flatMap(row => row.durations ?? []).sort((a,b) => a - b);
    const percentile = (fraction: number) => times[Math.ceil(times.length * fraction) - 1] ?? null;
    return { ...group, calls: group.entries.reduce((sum,row) => sum + (row.calls ?? 1), 0),
      median: percentile(.5), p95: percentile(.95) };
  }
  const breakdown = groups(selected, byProvider ? provider : operation).map(group => ({
    ...performance(group), details: groups(group.entries, byProvider ? operation : provider).map(performance),
  }));
  const calls = breakdown.reduce((sum, group) => sum + group.calls, 0);
  return { days, breakdown, calls, totals: total(selected) };
}
