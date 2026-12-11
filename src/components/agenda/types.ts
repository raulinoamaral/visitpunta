// One entry of the agenda, as plain data so client lists can filter it
export type AgendaEvent = {
  id: string
  /** Day in Uruguay, YYYY-MM-DD */
  date: string
  /** Last day, YYYY-MM-DD, for events that last several days (fairs, tournaments, festivals) */
  endDate?: string
  /** Start time, HH:MM, when the producer published it */
  time?: string
  title: string
  venue: string
  zone?: string
  type: string
  /** The event's own page, or the ticket page while it has none; empty when there is neither */
  href: string
  external?: boolean
  /** scheduled · postponed · cancelled */
  status?: string | null
}

export const AGENDA_TIME_ZONE = 'America/Montevideo'

/** Texts the agenda lists need, from the dictionary */
export type AgendaLabels = {
  all: string
  allTypes: string
  when: string
  what: string
  weekend: string
  week: string
  newYear: string
  empty: string
  tickets: string
  postponed: string
  types: Record<string, string>
}

/** Today's date in Uruguay, YYYY-MM-DD */
export function todayInUruguay(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', { timeZone: AGENDA_TIME_ZONE }).format(now)
}

/** The last day an event is on: its end date, or its only day */
export function lastDay(event: { date: string; endDate?: string }) {
  return event.endDate && event.endDate > event.date ? event.endDate : event.date
}

/** "5–8 ene" or "26 dic–4 ene": the days of an event that lasts several */
export function dayRangeText(from: string, to: string, lang: string) {
  const day = (date: string) => Number(date.slice(8))
  const month = new Intl.DateTimeFormat(lang, { month: 'short', timeZone: 'UTC' })
  const monthOf = (date: string) => month.format(dayOf(date)).replace('.', '')
  return from.slice(0, 7) === to.slice(0, 7)
    ? `${day(from)}–${day(to)} ${monthOf(to)}`
    : `${day(from)} ${monthOf(from)}–${day(to)} ${monthOf(to)}`
}

/** A YYYY-MM-DD date as a UTC noon Date, so weekday and month never shift with the viewer's zone */
export function dayOf(date: string) {
  return new Date(`${date}T12:00:00Z`)
}
