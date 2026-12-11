import type { CollectionConfig } from 'payload'
import { revalidateOnChange, revalidateOnDelete } from '@/lib/revalidate'

/**
 * Where events happen (MACA, Open Park, Narbona…). Written once, shown on every event held there:
 * what the place is, how to get there and how to get back at the end of the night.
 */
export const Venues: CollectionConfig = {
  slug: 'venues',
  labels: { singular: 'Lugar de eventos', plural: 'Lugares de eventos' },
  hooks: { afterChange: [revalidateOnChange], afterDelete: [revalidateOnDelete] },
  admin: {
    useAsTitle: 'name',
    defaultColumns: ['name', 'zone'],
    group: 'Agenda',
  },
  fields: [
    { name: 'name', type: 'text', required: true },
    {
      name: 'zone',
      type: 'text',
      admin: { description: 'Zona que se muestra junto al nombre: La Barra, Manantiales, Playa Brava…' },
    },
    { name: 'address', type: 'text', admin: { description: 'Dirección o referencia, para Google (datos estructurados).' } },
    {
      name: 'page',
      type: 'relationship',
      relationTo: ['places', 'experiences'],
      label: 'Ficha en la web',
      admin: { description: 'Si el lugar ya tiene ficha (La Huella, MACA…), el nombre en los eventos lleva ahí.' },
    },
    {
      name: 'description',
      type: 'textarea',
      localized: true,
      admin: { description: 'Qué es el lugar, en una o dos frases.' },
    },
    { name: 'howToGet', type: 'textarea', localized: true, label: 'Cómo llegar' },
    { name: 'howToReturn', type: 'textarea', localized: true, label: 'Cómo volver' },
    {
      name: 'nearbyStays',
      type: 'relationship',
      relationTo: 'places',
      hasMany: true,
      label: 'Dormir cerca',
      admin: { description: 'Hoteles que se muestran en los eventos de este lugar (dos funcionan bien).' },
    },
    {
      name: 'nearbyEats',
      type: 'relationship',
      relationTo: 'places',
      hasMany: true,
      label: 'Comer antes',
      admin: { description: 'Restaurantes que se muestran en los eventos de este lugar (tres funcionan bien).' },
    },
  ],
}
