export const PLACE_TYPES = {
  DORMIR: 'dormir',
  COMER: 'comer',
  SPOTS: 'spots',
} as const

export const ARTICLE_TYPES = [
  { label: 'Guía', value: 'guide' },
  { label: 'Selección', value: 'selection' },
  { label: 'Experiencia', value: 'experience' },
  { label: 'Temporada', value: 'season' },
] as const

export const ARTICLE_TYPE_LABELS: Record<string, string> = Object.fromEntries(
  ARTICLE_TYPES.map(({ value, label }) => [value, label])
)

// Kinds of events in the agenda; the agenda shows a filter for each kind that has events
export const EVENT_TYPES = [
  { label: 'Fiestas', value: 'fiestas' },
  { label: 'Recitales', value: 'recitales' },
  { label: 'Arte', value: 'arte' },
  { label: 'Deportes', value: 'deportes' },
  { label: 'Gastronomía', value: 'gastronomia' },
] as const

export const EVENT_STATUS = {
  SCHEDULED: 'scheduled',
  POSTPONED: 'postponed',
  CANCELLED: 'cancelled',
} as const
