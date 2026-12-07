// Dates are plain `YYYY-MM-DD` strings (game days). No date library.

const pad = (n: number): string => String(n).padStart(2, '0')

export function formatDay(y: number, m: number, d: number): string {
  return `${y}-${pad(m)}-${pad(d)}`
}

export function parseDay(day: string): { y: number; m: number; d: number } {
  const [y, m, d] = day.split('-').map(Number)
  return { y, m, d }
}

export function addDays(day: string, n: number): string {
  const { y, m, d } = parseDay(day)
  const t = new Date(Date.UTC(y, m - 1, d + n))
  return formatDay(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate())
}

export function monthOf(day: string): string {
  return day.slice(0, 7)
}

/** Whole days from a to b (b minus a). */
export function diffDays(a: string, b: string): number {
  const pa = parseDay(a)
  const pb = parseDay(b)
  return Math.round((Date.UTC(pb.y, pb.m - 1, pb.d) - Date.UTC(pa.y, pa.m - 1, pa.d)) / 86400000)
}

/** Every day from `from` to `to`, both included. Empty when from is after to. */
export function daysBetween(from: string, to: string): string[] {
  const out: string[] = []
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d)
  return out
}

/** The local calendar date of `now` minus `resetHour` hours. */
export function gameDay(now: Date, resetHour: number): string {
  const shifted = new Date(now.getTime() - resetHour * 3600000)
  return formatDay(shifted.getFullYear(), shifted.getMonth() + 1, shifted.getDate())
}

/** "Today" never goes behind lastProcessedDay + 1, even if the clock moved back. */
export function todayFor(now: Date, resetHour: number, lastProcessedDay: string): string {
  const floor = addDays(lastProcessedDay, 1)
  const g = gameDay(now, resetHour)
  return g > floor ? g : floor
}

/** "Sun, Dec 6" for a game day. */
export function dayLabel(day: string): string {
  const { y, m, d } = parseDay(day)
  return new Intl.DateTimeFormat('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    timeZone: 'UTC'
  }).format(new Date(Date.UTC(y, m - 1, d)))
}
