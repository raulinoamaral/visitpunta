import Link from 'next/link'
import Section from '@/components/sections/Section'
import SectionHead from '@/components/sections/SectionHead'
import { dayOf, todayInUruguay, type AgendaEvent } from './types'
import styles from './HomeAgenda.module.css'

type Props = {
  events: AgendaEvent[]
  agendaHref: string
  labels: { title: string; titleWeek: string; line: string; more: string }
  /** BCP 47 language for dates */
  lang: string
  /** Last section of the page: leaves room before the footer */
  last?: boolean
}

/**
 * Home: the next days with something on, one event per day (the first one), text only with the
 * date large, and the way to the full agenda. No filters: the home stays editorial.
 */
export default function HomeAgenda({ events, agendaHref, labels, lang, last }: Props) {
  const today = todayInUruguay()
  const inAWeek = new Date(dayOf(today).getTime() + 6 * 86400000).toISOString().slice(0, 10)
  const byDay = new Map<string, AgendaEvent>()
  for (const event of [...events].sort((a, b) => a.date.localeCompare(b.date))) {
    if (event.date >= today && !byDay.has(event.date)) byDay.set(event.date, event)
  }
  const next = [...byDay.values()].slice(0, 4)
  if (next.length === 0) return null
  const thisWeek = next.every((event) => event.date <= inAWeek)
  const weekday = new Intl.DateTimeFormat(lang, { weekday: 'long', timeZone: 'UTC' })
  const month = new Intl.DateTimeFormat(lang, { month: 'long', timeZone: 'UTC' })

  return (
    <Section last={last}>
      <SectionHead title={thisWeek ? labels.titleWeek : labels.title} line={labels.line} link={{ href: agendaHref, label: labels.more }} />
      <ol className={styles.row}>
        {next.map((event) => {
          const day = dayOf(event.date)
          const content = (
            <>
              <span className={styles.number}>{Number(event.date.slice(8))}</span>
              <span className={styles.when}>
                {weekday.format(day)} · {month.format(day)}
              </span>
              <span className={styles.title}>{event.title}</span>
              <span className={styles.place}>{event.venue}</span>
            </>
          )
          return (
            <li key={event.id}>
              {event.external ? (
                <a href={event.href} target="_blank" rel="noopener" className={styles.item}>
                  {content}
                </a>
              ) : (
                <Link href={event.href} className={styles.item}>
                  {content}
                </Link>
              )}
            </li>
          )
        })}
      </ol>
    </Section>
  )
}
