'use client'

import { useEffect, useState } from 'react'
import styles from './ShareEvent.module.css'

type Props = {
  title: string
  /** One line that goes with the link: date and place */
  text: string
  labels: { share: string; copyLink: string; copied: string }
}

function track(method: string) {
  const gtag = (window as any).gtag
  if (gtag) gtag('event', 'share', { method, content_type: 'event', item_id: window.location.pathname })
}

/**
 * Phones: the system share sheet (WhatsApp, Instagram, messages…). Computers: WhatsApp and copy link.
 * Sharing an event is how people plan a night with friends.
 */
export default function ShareEvent({ title, text, labels }: Props) {
  const [native, setNative] = useState(false)
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    setNative(typeof navigator.share === 'function' && window.matchMedia('(pointer: coarse)').matches)
  }, [])

  const url = () => window.location.href.split('#')[0]

  async function shareNative() {
    try {
      await navigator.share({ title, text, url: url() })
      track('native')
    } catch {
      // The person closed the share sheet
    }
  }

  function shareWhatsApp() {
    window.open(`https://wa.me/?text=${encodeURIComponent(`${title}. ${text}\n${url()}`)}`, '_blank', 'noopener')
    track('whatsapp')
  }

  async function copy() {
    await navigator.clipboard.writeText(url())
    setCopied(true)
    track('copy')
    setTimeout(() => setCopied(false), 2000)
  }

  if (native) {
    return (
      <div className={styles.share}>
        <button type="button" className={styles.button} onClick={shareNative}>
          {labels.share}
        </button>
      </div>
    )
  }

  return (
    <div className={styles.share}>
      <span className={styles.label}>{labels.share}</span>
      <button type="button" className={styles.button} onClick={shareWhatsApp}>
        WhatsApp
      </button>
      <button type="button" className={styles.button} onClick={copy}>
        {copied ? labels.copied : labels.copyLink}
      </button>
    </div>
  )
}
