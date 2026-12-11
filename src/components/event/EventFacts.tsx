import Link from 'next/link'
import styles from './EventFacts.module.css'

export type EventFact = { label: string; value: string; detail?: string; href?: string; external?: boolean }

/** The practical line of an event, under its title: when, where, tickets, age. Text only, thin rules */
export default function EventFacts({ facts }: { facts: EventFact[] }) {
  return (
    <dl className={styles.facts}>
      {facts.map((fact) => (
        <div key={fact.label} className={styles.fact}>
          <dt className={styles.label}>{fact.label}</dt>
          <dd className={styles.value}>
            {fact.href && fact.external ? (
              <a href={fact.href} target="_blank" rel="noopener" className={styles.link}>
                {fact.value} ↗
              </a>
            ) : fact.href ? (
              <Link href={fact.href} className={styles.link}>
                {fact.value} →
              </Link>
            ) : (
              fact.value
            )}
            {fact.detail && <span className={styles.detail}>{fact.detail}</span>}
          </dd>
        </div>
      ))}
    </dl>
  )
}
