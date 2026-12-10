import type { Field } from 'payload'

/** Lowercase, no accents, words joined by hyphens */
export function slugify(source: string) {
  return source
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9\s-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
}

/** Localized, unique slug filled from another field when left empty (same behavior as the articles') */
export function slugField(sourceField: string): Field {
  return {
    name: 'slug',
    type: 'text',
    localized: true,
    required: true,
    unique: true,
    admin: {
      components: {
        Field: {
          path: '/components/SlugField#SlugField',
          clientProps: { sourceField },
        },
      },
    },
    hooks: {
      beforeValidate: [
        ({ value, data }) => {
          const source = value || data?.[sourceField]
          return source ? slugify(source) : value
        },
      ],
    },
  }
}
