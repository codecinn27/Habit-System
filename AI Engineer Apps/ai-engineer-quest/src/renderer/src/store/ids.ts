export const newId = (): string => crypto.randomUUID()

let last = 0
/** Strictly increasing ISO timestamps, so XP events keep a stable order. */
export function stamp(): string {
  last = Math.max(Date.now(), last + 1)
  return new Date(last).toISOString()
}
