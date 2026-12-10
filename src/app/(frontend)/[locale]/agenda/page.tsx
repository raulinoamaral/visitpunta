import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import { getPayload } from 'payload'
import config from '@payload-config'
import AgendaList from '@/components/agenda/AgendaList'
import JsonLd from '@/components/JsonLd'
import { HTML_LANG, isLocale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { alternatesMetadata, staticAlternates } from '@/lib/alternates'
import { eventSchema, toAgendaEvent, upcomingEvents } from '@/lib/events'
import { breadcrumbSchema, pageUrl } from '@/lib/structuredData'
import { SECTION_SLUGS } from '@/i18n/routes'
import styles from './page.module.css'

// Rebuilt in the background at most every 5 minutes: new events show up and past days drop off
export const revalidate = 300

type Props = { params: Promise<{ locale: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { locale } = await params
  if (!isLocale(locale)) return {}
  const t = getDictionary(locale).agenda
  return {
    title: t.metaTitle,
    description: t.metaDescription,
    alternates: alternatesMetadata(staticAlternates('agenda'), locale),
    openGraph: { title: t.metaTitle, description: t.metaDescription },
  }
}

/** Every event worth knowing, day by day, with filters by date and kind */
export default async function AgendaPage({ params }: Props) {
  const { locale } = await params
  if (!isLocale(locale)) notFound()
  const t = getDictionary(locale)
  const payload = await getPayload({ config })
  const events = await upcomingEvents(payload, locale)

  const listSchema = {
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name: t.agenda.metaTitle,
    url: pageUrl(locale, SECTION_SLUGS.agenda[locale]),
    itemListElement: events.map((event, index) => ({ '@type': 'ListItem', position: index + 1, item: eventSchema(event, locale) })),
  }

  return (
    <main data-solid-header>
      <JsonLd data={listSchema} />
      <JsonLd data={breadcrumbSchema(locale, [{ name: t.agenda.heading, slug: SECTION_SLUGS.agenda[locale] }])} />
      <header className={styles.header}>
        <p className={styles.eyebrow}>{t.agenda.eyebrow}</p>
        <h1 className={styles.title}>{t.agenda.heading}</h1>
        <p className={styles.line}>{t.agenda.line}</p>
      </header>
      <AgendaList
        events={events.map((event) => toAgendaEvent(event, locale))}
        labels={{
          all: t.agenda.all,
          allTypes: t.agenda.allTypes,
          when: t.agenda.when,
          what: t.agenda.what,
          weekend: t.agenda.weekend,
          week: t.agenda.week,
          newYear: t.agenda.newYear,
          empty: t.agenda.empty,
          tickets: t.agenda.tickets,
          postponed: t.agenda.postponed,
          types: t.agenda.types,
        }}
        lang={HTML_LANG[locale]}
      />
    </main>
  )
}
