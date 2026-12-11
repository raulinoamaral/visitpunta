import type { Payload } from 'payload'
import ArticleHeader from '@/components/article/ArticleHeader'
import RenderTextBlock from '@/components/blocks/RenderTextBlock'
import RenderMediaBlock from '@/components/blocks/RenderMediaBlock'
import RenderQuoteBlock from '@/components/blocks/RenderQuoteBlock'
import EventFacts, { type EventFact } from '@/components/event/EventFacts'
import EventHero from '@/components/event/EventHero'
import EventVenue from '@/components/event/EventVenue'
import ShareEvent from '@/components/event/ShareEvent'
import JsonLd from '@/components/JsonLd'
import CardGrid from '@/components/sections/CardGrid'
import Section from '@/components/sections/Section'
import SectionHead from '@/components/sections/SectionHead'
import TextIndex from '@/components/sections/TextIndex'
import { todayInUruguay } from '@/components/agenda/types'
import { HTML_LANG, type Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { sectionHref } from '@/i18n/routes'
import { EVENT_STATUS } from '@/lib/constants'
import { eventDay, eventHref, eventSchema, ticketsLink, venuePageHref } from '@/lib/events'
import { isPublishedDoc, PUBLISHED } from '@/lib/published'
import { toSectionItems } from '@/lib/sectionItems'
import { breadcrumbSchema } from '@/lib/structuredData'
import articleStyles from './article.module.css'
import styles from './event.module.css'

type Props = { event: any; locale: Locale; payload: Payload }

const fill = (template: string, values: Record<string, string>) => template.replace(/\{(\w+)\}/g, (_, key) => values[key] ?? '')

/** Page of an event: when, where and tickets first; the story; the venue and the way back; what else is on */
export default async function EventPage({ event, locale, payload }: Props) {
  const t = getDictionary(locale)
  const e = t.event
  const lang = HTML_LANG[locale]
  const venue = typeof event.venue === 'object' ? event.venue : null
  const day = eventDay(event.date)
  const dayDate = new Date(`${day}T12:00:00Z`)
  const lastDay = event.endDate ? eventDay(event.endDate) : day
  const dayMonth = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long', timeZone: 'UTC' })
  // One day: "Sábado 10 de enero". Several: "Del 5 al 8 de enero"
  const dateText =
    lastDay > day
      ? fill(e.days, {
          start: day.slice(0, 7) === lastDay.slice(0, 7) ? String(Number(day.slice(8))) : dayMonth.format(dayDate),
          end: dayMonth.format(new Date(`${lastDay}T12:00:00Z`)),
        })
      : new Intl.DateTimeFormat(lang, { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' }).format(dayDate).replace(',', '')
  const dateLabel = dateText.charAt(0).toUpperCase() + dateText.slice(1)
  const venueHref = venuePageHref(venue, locale)
  const timeText = event.startTime
    ? event.endTime
      ? fill(e.fromTo, { start: event.startTime, end: event.endTime })
      : fill(e.from, { time: event.startTime })
    : e.timeTbc

  const facts: EventFact[] = [
    { label: e.when, value: dateLabel, detail: timeText },
    ...(venue ? [{ label: e.where, value: venue.name, detail: venue.zone || undefined, href: venueHref }] : []),
    ...(event.ticketsUrl
      ? [
          {
            label: e.tickets,
            value: event.ticketsSeller || e.tickets,
            href: ticketsLink(event.ticketsUrl),
            external: true,
            detail: event.ticketsNote || undefined,
          },
        ]
      : []),
    ...(event.ageLimit ? [{ label: e.age, value: event.ageLimit }] : []),
  ]

  const past = lastDay < todayInUruguay()
  const notice = past ? e.past : event.status === EVENT_STATUS.POSTPONED ? e.postponed : event.status === EVENT_STATUS.CANCELLED ? e.cancelled : null

  // Other events the same day, anywhere: the reader is choosing a night. Not for fairs and
  // tournaments of several days, where "that same day" means little
  const sameDayDocs =
    lastDay > day
      ? []
      : (
          await payload.find({
            collection: 'events',
            locale,
            where: { and: [PUBLISHED, { date: { equals: event.date } }, { id: { not_equals: event.id } }] },
            depth: 1,
            limit: 6,
            sort: 'startTime',
          })
        ).docs

  const stays = (venue?.nearbyStays ?? []).filter(isPublishedDoc)
  const eats = (venue?.nearbyEats ?? []).filter(isPublishedDoc)
  const hasVenueBand = venue && (venue.description || venue.howToGet || venue.howToReturn)

  return (
    <main>
      <JsonLd data={eventSchema(event, locale)} />
      <JsonLd data={breadcrumbSchema(locale, [{ name: event.title, slug: event.slug }])} />
      <article>
        <EventHero image={event.heroImage}>
          <ArticleHeader
            locale={locale}
            title={event.title}
            tagline={event.tagline}
            typeLabel={e.types[event.type]}
            notesHref={sectionHref('agenda', locale)}
            zones={venue?.zone ? [venue.zone] : []}
            updatedTemplate={e.verified}
            updatedAt={event.verifiedAt || event.updatedAt}
          />
          {notice && <p className={styles.notice}>{notice}</p>}
          <EventFacts facts={facts} />
          <ShareEvent
            title={event.title}
            text={`${dateLabel}${venue ? `, ${venue.name}` : ''}.`}
            labels={{ share: e.share, copyLink: e.copyLink, copied: e.copied }}
          />
        </EventHero>

        {event.layout?.length > 0 && (
          <div className={articleStyles.content}>
            {event.layout.map((block: any) => {
              if (block.blockType === 'textBlock') {
                return (
                  <div key={block.id} className={articleStyles.contentText}>
                    <RenderTextBlock content={block.content} locale={locale} />
                  </div>
                )
              }
              if (block.blockType === 'mediaBlock') {
                return (
                  <div key={block.id} className={block.variant === 'inline' ? articleStyles.contentText : articleStyles.contentBreakout}>
                    <RenderMediaBlock images={block.images} variant={block.variant} />
                  </div>
                )
              }
              if (block.blockType === 'quoteBlock') {
                return (
                  <div key={block.id} className={articleStyles.contentText}>
                    <RenderQuoteBlock text={block.text} attribution={block.attribution} />
                  </div>
                )
              }
              return null
            })}
          </div>
        )}

        {hasVenueBand && (
          <EventVenue
            label={e.venue}
            name={venue.name}
            href={venueHref}
            text={venue.description ?? ''}
            notes={[
              ...(venue.howToGet ? [{ title: e.howToGet, text: venue.howToGet }] : []),
              ...(venue.howToReturn ? [{ title: e.howToReturn, text: venue.howToReturn }] : []),
            ]}
          />
        )}

        {sameDayDocs.length > 0 && (
          <Section last={stays.length === 0 && eats.length === 0}>
            <SectionHead title={e.sameDay} line={e.sameDayLine} link={{ href: sectionHref('agenda', locale), label: e.fullAgenda }} />
            <TextIndex
              entries={sameDayDocs.map((other: any) => {
                const otherVenue = typeof other.venue === 'object' ? other.venue : null
                return {
                  id: String(other.id),
                  href: eventHref(other, locale).href,
                  label: [otherVenue?.name, other.startTime].filter(Boolean).join(' · '),
                  title: other.title,
                }
              })}
            />
          </Section>
        )}

        {stays.length > 0 && (
          <Section last={eats.length === 0}>
            <SectionHead title={e.stayNear} line={e.stayNearLine} />
            <CardGrid items={toSectionItems(stays, locale)} variant="wide" bookingLabel={t.stay.booking} />
          </Section>
        )}

        {eats.length > 0 && (
          <Section last>
            <SectionHead title={e.eatBefore} line={e.eatBeforeLine} />
            <CardGrid items={toSectionItems(eats, locale)} variant="tall" />
          </Section>
        )}
      </article>
    </main>
  )
}
