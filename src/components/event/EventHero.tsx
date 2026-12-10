import type { ReactNode } from 'react'
import Image from 'next/image'
import PageHero from '@/components/PageHero'
import styles from './EventHero.module.css'

type Props = {
  image?: { url: string; width?: number | null; height?: number | null; alt?: string | null } | null
  /** Title, line, facts and share: beside a vertical photo, under a horizontal one */
  children: ReactNode
}

/**
 * The cover takes the shape of its photo. Horizontal: the usual full-width cover, text below.
 * Vertical (most artist and phone photos): on computers the photo fills half the screen and the
 * text sits beside it; on phones the photo leads and the text follows.
 */
export default function EventHero({ image, children }: Props) {
  if (!image?.url) return <div className={styles.plain}>{children}</div>

  const vertical = Boolean(image.width && image.height && image.height > image.width)
  if (!vertical) {
    return (
      <>
        <PageHero image={image.url} title="" />
        {children}
      </>
    )
  }

  return (
    <section className={styles.split} data-solid-header>
      <div className={styles.photo}>
        <Image
          src={image.url}
          alt={image.alt ?? ''}
          fill
          priority
          sizes="(max-width: 768px) 100vw, 50vw"
          className={styles.image}
        />
      </div>
      <div className={styles.text}>{children}</div>
    </section>
  )
}
