import type { CollectionAfterChangeHook, CollectionConfig } from 'payload'
import { notifyIndexNow } from '@/lib/indexNow'
import { EVENT_STATUS, EVENT_TYPES } from '@/lib/constants'
import { TextBlock } from '@/blocks/TextBlock'
import { MediaBlock } from '@/blocks/MediaBlock'
import { QuoteBlock } from '@/blocks/QuoteBlock'
import { slugField } from '@/fields/slug'
import { revalidateOnChange, revalidateOnDelete } from '@/lib/revalidate'

// Only events with a page of their own are worth pinging search engines about
const notifyIfPage: CollectionAfterChangeHook = (args) => (args.doc?.hasPage ? notifyIndexNow(args) : args.doc)

/**
 * The agenda: every event worth knowing, of any kind. All of them show in the agenda with their
 * ticket link; the big ones (hasPage) also get a page of their own, at the root like the notes.
 * An event that already has a note keeps it: "note" sends the agenda there instead.
 */
export const Events: CollectionConfig = {
  slug: 'events',
  labels: { singular: 'Evento', plural: 'Eventos' },
  hooks: { afterChange: [notifyIfPage, revalidateOnChange], afterDelete: [revalidateOnDelete] },
  defaultSort: 'date',
  admin: {
    useAsTitle: 'title',
    defaultColumns: ['title', 'date', 'venue', 'type', 'hasPage', 'published'],
    group: 'Agenda',
  },
  fields: [
    { name: 'title', type: 'text', localized: true, required: true },
    slugField('title'),
    {
      type: 'row',
      fields: [
        { name: 'type', type: 'select', required: true, options: [...EVENT_TYPES], admin: { width: '25%' } },
        {
          name: 'published',
          type: 'checkbox',
          localized: true,
          label: 'Publicado en este idioma',
          defaultValue: false,
          admin: { width: '25%' },
        },
        {
          name: 'hasPage',
          type: 'checkbox',
          label: 'Tiene página propia',
          defaultValue: false,
          admin: { width: '25%', description: 'Solo los eventos grandes. Los demás aparecen en la agenda con su link de entradas.' },
        },
        {
          name: 'status',
          type: 'select',
          defaultValue: EVENT_STATUS.SCHEDULED,
          options: [
            { label: 'Confirmado', value: EVENT_STATUS.SCHEDULED },
            { label: 'Postergado', value: EVENT_STATUS.POSTPONED },
            { label: 'Suspendido', value: EVENT_STATUS.CANCELLED },
          ],
          admin: { width: '25%' },
        },
      ],
    },
    {
      type: 'tabs',
      tabs: [
        {
          label: 'Cuándo y dónde',
          fields: [
            {
              type: 'row',
              fields: [
                {
                  name: 'date',
                  type: 'date',
                  required: true,
                  label: 'Fecha',
                  admin: { width: '25%', date: { pickerAppearance: 'dayOnly', displayFormat: 'dd/MM/yyyy' } },
                },
                {
                  name: 'endDate',
                  type: 'date',
                  label: 'Hasta',
                  admin: {
                    width: '25%',
                    date: { pickerAppearance: 'dayOnly', displayFormat: 'dd/MM/yyyy' },
                    description: 'Solo si dura varios días (ferias, torneos, festivales).',
                  },
                },
                { name: 'startTime', type: 'text', label: 'Hora de inicio', admin: { width: '25%', description: 'HH:MM. Vacío si no se anunció.' } },
                { name: 'endTime', type: 'text', label: 'Hora de fin', admin: { width: '25%', description: 'HH:MM, puede ser del día siguiente.' } },
              ],
            },
            { name: 'venue', type: 'relationship', relationTo: 'venues', required: true },
            { name: 'performers', type: 'text', hasMany: true, label: 'Quiénes tocan', admin: { description: 'Primero el principal.' } },
            { name: 'organizer', type: 'text', label: 'Productora' },
            { name: 'ageLimit', type: 'text', localized: true, label: 'Edad', admin: { description: 'Ej.: "Mayores de 18".' } },
            {
              type: 'row',
              fields: [
                { name: 'ticketsUrl', type: 'text', label: 'Link de entradas', admin: { width: '66%' } },
                { name: 'ticketsSeller', type: 'text', label: 'Ticketera', admin: { width: '34%', description: 'Passline, Entraste…' } },
              ],
            },
            {
              name: 'ticketsNote',
              type: 'text',
              localized: true,
              label: 'Nota de entradas',
              admin: { description: 'Opcional, sin precios: "La general sirve para entrar hasta las 19:30".' },
            },
          ],
        },
        {
          label: 'Página',
          description: 'Solo para eventos con página propia.',
          fields: [
            { name: 'tagline', type: 'text', localized: true, admin: { description: 'La línea bajo el título.' } },
            { name: 'heroImage', type: 'upload', relationTo: 'media' },
            {
              name: 'layout',
              type: 'blocks',
              localized: true,
              blocks: [TextBlock, MediaBlock, QuoteBlock],
            },
            {
              name: 'note',
              type: 'relationship',
              relationTo: 'articles',
              admin: { description: 'Si el evento ya tiene una nota propia, la agenda lleva ahí.' },
            },
          ],
        },
        {
          label: 'Control',
          fields: [
            { name: 'source', type: 'text', label: 'Fuente', admin: { description: 'Dónde se confirmó (ticketera, productora).' } },
            { name: 'verifiedAt', type: 'date', label: 'Verificado el', admin: { date: { pickerAppearance: 'dayOnly' } } },
          ],
        },
        {
          label: 'SEO',
          fields: [
            { name: 'seoTitle', type: 'text', localized: true },
            { name: 'seoDescription', type: 'textarea', localized: true },
          ],
        },
      ],
    },
  ],
}
