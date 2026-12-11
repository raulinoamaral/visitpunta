import Link from 'next/link'
import Section from '@/components/sections/Section'
import SectionHead from '@/components/sections/SectionHead'
import { dayOf, lastDay, todayInUruguay, type AgendaEvent } from './types'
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
  // An event that has already started and lasts several days counts for today
  const shownDay = (event: AgendaEvent) => (event.date < today ? today : event.date)
  for (const event of [...events].sort((a, b) => shownDay(a).localeCompare(shownDay(b)))) {
    if (lastDay(event) >= today && !byDay.has(shownDay(event))) byDay.set(shownDay(event), event)
  }
  const next = [...byDay.values()].slice(0, 4)
  if (next.length === 0) return null
  const thisWeek = next.every((event) => shownDay(event) <= inAWeek)
  const weekday = new Intl.DateTimeFormat(lang, { weekday: 'long', timeZone: 'UTC' })
  const month = new Intl.DateTimeFormat(lang, { month: 'long', timeZone: 'UTC' })

  return (
    <Section last={last}>
      <SectionHead title={thisWeek ? labels.titleWeek : labels.title} line={labels.line} link={{ href: agendaHref, label: labels.more }} />
      <ol className={styles.row}>
        {next.map((event) => {
          const date = shownDay(event)
          const day = dayOf(date)
          const content = (
            <>
              <span className={styles.number}>{Number(date.slice(8))}</span>
              <span className={styles.when}>
                {weekday.format(day)} · {month.format(day)}
              </span>
              <span className={styles.title}>{event.title}</span>
              <span className={styles.place}>{event.venue}</span>
            </>
          )
          return (
            <li key={date}>
              {!event.href ? (
                <div className={styles.item}>{content}</div>
              ) : event.external ? (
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
