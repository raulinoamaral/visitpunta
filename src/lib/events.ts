import type { Payload } from 'payload'
import type { AgendaEvent } from '@/components/agenda/types'
import { todayInUruguay } from '@/components/agenda/types'
import { HTML_LANG, localePath, type Locale } from '@/i18n/config'
import { EVENT_STATUS } from '@/lib/constants'
import { PUBLISHED } from '@/lib/published'
import { absoluteUrl, pageUrl, publisherRef } from '@/lib/structuredData'

/** The day of an event (stored as a date at midnight UTC or Uruguay time) as YYYY-MM-DD in Uruguay */
export function eventDay(date: string) {
  // Day-only dates are saved at noon UTC by the admin picker; formatting in Uruguay keeps the same day
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Montevideo' }).format(new Date(date))
}

/** Our own page of the venue (a restaurant, a hotel, an experience), when it has one and it is published here */
export function venuePageHref(venue: any, locale: Locale): string | undefined {
  const page = venue?.page?.value
  if (!page || typeof page !== 'object' || !page.slug || !page.published) return undefined
  return localePath(locale, page.slug)
}

/** Where a click on the event goes: its page, its note, or the tickets while it has neither */
export function eventHref(event: any, locale: Locale): { href: string; external: boolean } {
  if (event.hasPage) return { href: localePath(locale, event.slug), external: false }
  const note = typeof event.note === 'object' ? event.note : null
  if (note?.slug && note?.published) return { href: localePath(locale, note.slug), external: false }
  return { href: event.ticketsUrl || localePath(locale, 'agenda'), external: Boolean(event.ticketsUrl) }
}

/** Ticket links carry where the visitor came from, so ticket sites can count it */
export function ticketsLink(url: string) {
  try {
    const link = new URL(url)
    if (!link.searchParams.has('utm_source')) link.searchParams.set('utm_source', 'visitpunta')
    return link.toString()
  } catch {
    return url
  }
}

export function toAgendaEvent(event: any, locale: Locale): AgendaEvent {
  const venue = typeof event.venue === 'object' ? event.venue : null
  const { href, external } = eventHref(event, locale)
  // With no page, note or tickets there is nowhere to go: the entry is plain text
  const nowhere = !external && href === localePath(locale, 'agenda')
  return {
    id: String(event.id),
    date: eventDay(event.date),
    ...(event.endDate && { endDate: eventDay(event.endDate) }),
    time: event.startTime || undefined,
    title: event.title,
    venue: venue?.name ?? '',
    zone: venue?.zone || undefined,
    type: event.type,
    href: nowhere ? '' : external ? ticketsLink(href) : href,
    external,
    status: event.status,
  }
}

/** Published events that are still on from today (Uruguay time), in date order */
export async function upcomingEvents(payload: Payload, locale: Locale, limit = 300) {
  const today = todayInUruguay()
  const { docs } = await payload.find({
    collection: 'events',
    locale,
    where: { and: [PUBLISHED, { or: [{ date: { greater_than_equal: `${today}T00:00:00.000Z` } }, { endDate: { greater_than_equal: `${today}T00:00:00.000Z` } }] }, { status: { not_equals: EVENT_STATUS.CANCELLED } }] },
    sort: 'date',
    depth: 1,
    limit,
  })
  return docs
}

/**
 * Start and end as ISO dates with Uruguay's offset; an end time earlier than the start falls on the
 * next day. Events of several days end on their last day.
 */
export function eventTimes(event: any) {
  const day = eventDay(event.date)
  const start = event.startTime ? `${day}T${event.startTime}:00-03:00` : day
  if (event.endDate) {
    const last = eventDay(event.endDate)
    return { start, end: event.endTime ? `${last}T${event.endTime}:00-03:00` : last }
  }
  if (!event.endTime || !event.startTime) return { start, end: undefined }
  const endDay = event.endTime <= event.startTime ? new Date(new Date(`${day}T12:00:00Z`).getTime() + 86400000).toISOString().slice(0, 10) : day
  return { start, end: `${endDay}T${event.endTime}:00-03:00` }
}

const STATUS_SCHEMA: Record<string, string> = {
  [EVENT_STATUS.SCHEDULED]: 'https://schema.org/EventScheduled',
  [EVENT_STATUS.POSTPONED]: 'https://schema.org/EventPostponed',
  [EVENT_STATUS.CANCELLED]: 'https://schema.org/EventCancelled',
}

/** schema.org Event, so search engines can show the date, the place and the tickets */
export function eventSchema(event: any, locale: Locale) {
  const venue = typeof event.venue === 'object' ? event.venue : null
  const { start, end } = eventTimes(event)
  const image = event.heroImage?.url ? absoluteUrl(event.heroImage.url) : undefined
  return {
    '@context': 'https://schema.org',
    '@type': event.type === 'recitales' ? 'MusicEvent' : 'Event',
    name: event.title,
    description: event.seoDescription || event.tagline || undefined,
    startDate: start,
    ...(end && { endDate: end }),
    eventStatus: STATUS_SCHEMA[event.status] ?? STATUS_SCHEMA[EVENT_STATUS.SCHEDULED],
    eventAttendanceMode: 'https://schema.org/OfflineEventAttendanceMode',
    inLanguage: HTML_LANG[locale],
    url: event.hasPage ? pageUrl(locale, event.slug) : undefined,
    ...(image && { image: [image] }),
    location: {
      '@type': 'Place',
      name: venue?.name,
      ...(venuePageHref(venue, locale) && { url: pageUrl(locale, venue.page.value.slug) }),
      address: {
        '@type': 'PostalAddress',
        streetAddress: venue?.address || undefined,
        addressLocality: venue?.zone || 'Punta del Este',
        addressRegion: 'Maldonado',
        addressCountry: 'UY',
      },
    },
    ...(event.performers?.length && {
      performer: event.performers.map((name: string) => ({ '@type': event.type === 'recitales' ? 'MusicGroup' : 'Person', name })),
    }),
    ...(event.organizer && { organizer: { '@type': 'Organization', name: event.organizer } }),
    ...(event.ticketsUrl && {
      offers: { '@type': 'Offer', url: event.ticketsUrl, availability: 'https://schema.org/InStock', validFrom: event.createdAt },
    }),
    publisher: publisherRef(),
  }
}
