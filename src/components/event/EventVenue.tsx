import Link from 'next/link'
import styles from './EventVenue.module.css'

type Props = {
  label: string
  name: string
  /** Our own page of the place, when it has one */
  href?: string
  text: string
  /** How to get there and how to get back, side by side */
  notes: { title: string; text: string }[]
}

/** The venue of an event, on a sand band: what the place is, and how to get there and back */
export default function EventVenue({ label, name, href, text, notes }: Props) {
  return (
    <section className={styles.band}>
      <div className={styles.inner}>
        <div className={styles.lead}>
          <span className={styles.label}>{label}</span>
          <h2 className={styles.name}>
            {href ? (
              <Link href={href} className={styles.nameLink}>
                {name} →
              </Link>
            ) : (
              name
            )}
          </h2>
          <p className={styles.text}>{text}</p>
        </div>
        <div className={styles.notes}>
          {notes.map((note) => (
            <div key={note.title}>
              <h3 className={styles.noteTitle}>{note.title}</h3>
              <p className={styles.noteText}>{note.text}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
