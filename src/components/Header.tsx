'use client'

import { useState, useEffect, useRef } from 'react'
import Link from 'next/link'
import LanguageSwitch from './LanguageSwitch'
import MenuOverlay from './MenuOverlay'
import { HTML_LANG, localePath, type Locale } from '@/i18n/config'
import { getDictionary } from '@/i18n/dictionaries'
import { sectionHref } from '@/i18n/routes'
import Logo from './Logo'
import styles from './Header.module.css'

type Props = {
  locale: Locale
}

export default function Header({ locale }: Props) {
  const t = getDictionary(locale)
  const otherLocale: Locale = locale === 'es' ? 'pt' : 'es'
  const [scrolled, setScrolled] = useState(false)
  const [hidden, setHidden] = useState(false)
  const lastScrollY = useRef(0)
  const headerRef = useRef<HTMLElement>(null)

  const links = [
    { href: sectionHref('stay', locale), label: t.nav.stay },
    { href: sectionHref('eat', locale), label: t.nav.eat },
    { href: sectionHref('explore', locale), label: t.nav.explore },
    { href: sectionHref('agenda', locale), label: t.nav.agenda },
  ]

  useEffect(() => {
    function handleScroll() {
      const currentY = window.scrollY
      setScrolled(currentY > window.innerHeight * 0.7)
      const isHidden = currentY > 100 && currentY > lastScrollY.current
      setHidden(isHidden)
      lastScrollY.current = currentY
      // How much of the top of the screen the header covers, for bars that stick under it (agenda filters).
      // On phones the header sits at the bottom, so nothing is covered at the top
      const coversTop = !isHidden && !window.matchMedia('(max-width: 768px)').matches
      document.documentElement.style.setProperty('--header-offset', coversTop ? `${headerRef.current?.offsetHeight ?? 0}px` : '0px')
    }
    handleScroll()
    window.addEventListener('scroll', handleScroll, { passive: true })
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  return (
    <header ref={headerRef} className={`${styles.header} ${scrolled ? styles.scrolled : ''} ${hidden ? styles.hidden : ''}`}>
      <Link href={localePath(locale)} aria-label={t.nav.home} className={styles.brand}>
        <Logo />
      </Link>

      <nav className={styles.nav}>
        {/* Phones: these move into the menu */}
        {links.map((link) => (
          <Link key={link.href} href={link.href} className={styles.navLink}>{link.label}</Link>
        ))}
        <LanguageSwitch
          locale={otherLocale}
          hrefLang={HTML_LANG[otherLocale]}
          homeHref={localePath(otherLocale)}
          label={t.nav.switchLanguage}
        />
        <MenuOverlay links={links} menuLabel={t.nav.menu} closeLabel={t.nav.close} />
      </nav>
    </header>
  )
}
