'use client'

import { useMemo, useState } from 'react'
import Link from 'next/link'
import { dayOf, dayRangeText, lastDay, todayInUruguay, type AgendaEvent, type AgendaLabels } from './types'
import styles from './AgendaList.module.css'

type Props = {
  events: AgendaEvent[]
  labels: AgendaLabels
  /** BCP 47 language for dates (es-UY, pt-BR) */
  lang: string
}

type Range = { id: string; label: string; from: string; to: string }

const plusDays = (date: string, days: number) => {
  const d = dayOf(date)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

/** When: this weekend, this week, the year-end week and each month with events. Every range is inclusive */
function ranges(events: AgendaEvent[], today: string, labels: AgendaLabels, lang: string): Range[] {
  const weekday = dayOf(today).getUTCDay()
  // Friday of this weekend: ahead on weekdays, behind on Saturday and Sunday
  const friday = plusDays(today, weekday === 6 ? -1 : weekday === 0 ? -2 : 5 - weekday)
  const out: Range[] = [
    { id: 'weekend', label: labels.weekend, from: weekday === 0 || weekday === 6 ? today : friday, to: plusDays(friday, 2) },
    { id: 'week', label: labels.week, from: today, to: plusDays(today, 6) },
  ]
  const year = Number(today.slice(0, 4)) - (today.slice(5, 7) === '01' ? 1 : 0)
  const newYear = { id: 'new-year', label: labels.newYear, from: `${year}-12-26`, to: `${year + 1}-01-01` }
  if (events.some((event) => event.date <= newYear.to && lastDay(event) >= newYear.from)) out.push(newYear)
  const monthName = new Intl.DateTimeFormat(lang, { month: 'long', timeZone: 'UTC' })
  for (const month of [...new Set(events.map((event) => event.date.slice(0, 7)))].sort()) {
    out.push({ id: month, label: capitalize(monthName.format(dayOf(`${month}-01`))), from: `${month}-01`, to: `${month}-31` })
  }
  return out
}

/** The whole agenda is in the HTML; the filters only hide entries, so search engines see every event */
export default function AgendaList({ events, labels, lang }: Props) {
  const today = todayInUruguay()
  const upcoming = useMemo(
    () => events.filter((event) => lastDay(event) >= today).sort((a, b) => (a.date + (a.time ?? '')).localeCompare(b.date + (b.time ?? ''))),
    [events, today],
  )
  const when = useMemo(() => ranges(upcoming, today, labels, lang), [upcoming, today, labels, lang])
  const presentTypes = [...new Set(upcoming.map((event) => event.type))]
  const [range, setRange] = useState<string>('all')
  const [type, setType] = useState<string>('all')

  const weekday = new Intl.DateTimeFormat(lang, { weekday: 'short', timeZone: 'UTC' })
  const month = new Intl.DateTimeFormat(lang, { month: 'short', timeZone: 'UTC' })
  const active = when.find((item) => item.id === range)
  // An event that lasts several days shows while it is on: under its first day, or under the first
  // day of the chosen range (or today) once it has started
  const shown = upcoming.filter(
    (event) => (!active || (event.date <= active.to && lastDay(event) >= active.from)) && (type === 'all' || event.type === type),
  )
  const firstShownDay = (event: AgendaEvent) => [event.date, today, active?.from ?? today].sort().at(-1)!
  const days = [...shown]
    .sort((a, b) => (firstShownDay(a) + (a.time ?? '')).localeCompare(firstShownDay(b) + (b.time ?? '')))
    .reduce<Record<string, AgendaEvent[]>>((acc, event) => {
      ;(acc[firstShownDay(event)] ??= []).push(event)
      return acc
    }, {})

  return (
    <div className={styles.agenda}>
      <div className={styles.filters} data-sticky-filters>
        <div className={styles.row} role="group" aria-label={labels.when}>
          <button type="button" className={range === 'all' ? styles.on : styles.pill} onClick={() => setRange('all')}>
            {labels.all}
          </button>
          {when.map((item) => (
            <button key={item.id} type="button" className={range === item.id ? styles.on : styles.pill} onClick={() => setRange(item.id)}>
              {item.label}
            </button>
          ))}
        </div>
        {presentTypes.length > 1 && (
          <div className={styles.row} role="group" aria-label={labels.what}>
            <button type="button" className={type === 'all' ? styles.on : styles.pill} onClick={() => setType('all')}>
              {labels.allTypes}
            </button>
            {presentTypes.map((value) => (
              <button key={value} type="button" className={type === value ? styles.on : styles.pill} onClick={() => setType(value)}>
                {labels.types[value] ?? value}
              </button>
            ))}
          </div>
        )}
      </div>

      {shown.length === 0 && <p className={styles.empty}>{labels.empty}</p>}

      <ol className={styles.days}>
        {Object.entries(days).map(([date, items]) => (
          <li key={date} className={styles.day}>
            <div className={styles.date}>
              <span className={styles.number}>{Number(date.slice(8))}</span>
              <span className={styles.weekday}>
                {weekday.format(dayOf(date)).replace('.', '')} · {month.format(dayOf(date)).replace('.', '')}
              </span>
            </div>
            <ul className={styles.events}>
              {items.map((event) => {
                const body = (
                  <>
                    <span className={styles.time}>{event.time ?? ''}</span>
                    <span className={styles.main}>
                      <span className={styles.title}>{event.title}</span>
                      <span className={styles.place}>
                        {event.venue}
                        {event.zone && event.zone !== event.venue ? `, ${event.zone}` : ''}
                        {event.endDate ? ` · ${dayRangeText(event.date, event.endDate, lang)}` : ''}
                        {event.status === 'postponed' ? ` · ${labels.postponed}` : ''}
                      </span>
                    </span>
                    <span className={styles.type}>
                      {event.external
                        ? `${labels.tickets} ↗`
                        : `${labels.types[event.type] ?? event.type}${event.href ? ' →' : ''}`}
                    </span>
                  </>
                )
                return (
                  <li key={event.id}>
                    {!event.href ? (
                      <div className={styles.entry}>{body}</div>
                    ) : event.external ? (
                      <a
                        href={event.href}
                        target="_blank"
                        rel="noopener"
                        className={styles.entry}
                        onClick={() => (window as any).gtag?.('event', 'tickets_click', { event_label: event.title, link_url: event.href })}
                      >
                        {body}
                      </a>
                    ) : (
                      <Link href={event.href} className={styles.entry}>
                        {body}
                      </Link>
                    )}
                  </li>
                )
              })}
            </ul>
          </li>
        ))}
      </ol>
    </div>
  )
}
