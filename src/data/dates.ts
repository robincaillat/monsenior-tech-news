// Les dates des sources sont des chaînes « AAAA-MM-JJ HH:MM » en heure de Paris.
// On ne les convertit jamais en instant : on découpe la chaîne, ce qui évite
// tout décalage de fuseau.

const WEEKDAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi']
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre']
const MONTHS_SHORT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.']

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/

/** `2026-12-10 23:24` → `{ day: '2026-12-10', time: '23:24' }` */
export function splitDateTime(value: string): { day: string; time: string } {
  const v = value.trim()
  return { day: v.slice(0, 10), time: v.slice(11, 16) }
}

/** Vrai pour une date `AAAA-MM-JJ` qui existe au calendrier. */
export function isValidDay(day: string): boolean {
  const m = DAY_RE.exec(day)
  if (!m) return false
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])]
  const date = new Date(Date.UTC(y, mo - 1, d))
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d
}

function parts(day: string) {
  const [y, m, d] = day.split('-').map(Number)
  const weekday = new Date(Date.UTC(y, m - 1, d)).getUTCDay()
  return { y, m, d, weekday }
}

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)
const dayNum = (d: number) => (d === 1 ? '1er' : String(d))
const pad = (n: number) => String(n).padStart(2, '0')

/** `Jeudi 10 décembre` */
export function longDate(day: string): string {
  const { m, d, weekday } = parts(day)
  return `${cap(WEEKDAYS[weekday])} ${dayNum(d)} ${MONTHS[m - 1]}`
}

/** `Jeudi` */
export function weekdayName(day: string): string {
  return cap(WEEKDAYS[parts(day).weekday])
}

/** `9 déc.` */
export function shortDate(day: string): string {
  const { m, d } = parts(day)
  return `${dayNum(d)} ${MONTHS_SHORT[m - 1]}`
}

/** `10/12/2026` */
export function numericDate(day: string): string {
  const { y, m, d } = parts(day)
  return `${pad(d)}/${pad(m)}/${y}`
}

/** `2026-12-10 23:24` → `10/12 23:24` */
export function compactDateTime(value: string): string {
  const { day, time } = splitDateTime(value)
  if (!isValidDay(day)) return value || '—'
  const { m, d } = parts(day)
  return `${pad(d)}/${pad(m)} ${time}`.trim()
}

/** `2026-12-10 23:24` → `10/12/2026 23:24` */
export function fullDateTime(value: string): string {
  const { day, time } = splitDateTime(value)
  if (!isValidDay(day)) return value || '—'
  return `${numericDate(day)} ${time}`.trim()
}
