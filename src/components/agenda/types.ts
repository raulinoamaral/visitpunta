// One entry of the agenda, as plain data so client lists can filter it
export type AgendaEvent = {
  id: string
  /** Day in Uruguay, YYYY-MM-DD */
  date: string
  /** Start time, HH:MM, when the producer published it */
  time?: string
  title: string
  venue: string
  zone?: string
  type: string
  /** The event's own page, or the ticket page while it has none */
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

/** A YYYY-MM-DD date as a UTC noon Date, so weekday and month never shift with the viewer's zone */
export function dayOf(date: string) {
  return new Date(`${date}T12:00:00Z`)
}
