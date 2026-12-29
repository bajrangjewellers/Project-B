import { defineField, defineType } from 'sanity';

export const productType = defineType({
  name: 'product',
  title: 'Jewellery Piece',
  type: 'document',
  fields: [
    defineField({
      name: 'code',
      title: 'Design Code',
      type: 'string',
      description: 'Unique showroom code, e.g. BJ-NK-101',
      validation: (rule) =>
        rule
          .required()
          .max(32)
          .regex(/^[A-Z0-9][A-Z0-9._\-/ ]{1,31}$/i, {
            name: 'design code',
            invert: false,
          }),
    }),
    defineField({
      name: 'category',
      title: 'Category',
      type: 'string',
      options: {
        list: [
          { title: 'Necklaces', value: 'necklaces' },
          { title: 'Earrings', value: 'earrings' },
          { title: 'Bangles', value: 'bangles' },
          { title: 'Rings', value: 'rings' },
        ],
        layout: 'radio',
      },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'purity',
      title: 'Gold Purity',
      type: 'string',
      initialValue: '22K',
      options: {
        list: ['24K', '22K', '20K', '18K'],
        layout: 'radio',
      },
      validation: (rule) => rule.required(),
    }),
    defineField({
      name: 'approxWeightGrams',
      title: 'Approx Weight (grams)',
      type: 'number',
      validation: (rule) => rule.required().positive().max(10000),
    }),
    defineField({
      name: 'nameEn',
      title: 'Name (English)',
      type: 'string',
      validation: (rule) => rule.required().max(120),
    }),
    defineField({
      name: 'nameHi',
      title: 'Name (Hindi)',
      type: 'string',
      validation: (rule) => rule.max(160),
    }),
    defineField({
      name: 'image',
      title: 'Product Photo',
      type: 'image',
      options: { hotspot: true },
      description: 'Upload a JPG, PNG, or WebP photograph (served securely via cdn.sanity.io).',
    }),
    defineField({
      name: 'imagePath',
      title: 'Fallback Local Image Path (optional)',
      type: 'string',
      description: 'Only used when no photo is uploaded above, e.g. /images/hero-necklace.webp',
      validation: (rule) =>
        rule.custom((val) => {
          if (!val) return true;
          return /^\/images\/[a-zA-Z0-9._\-/]+$/.test(val) && !val.includes('..')
            ? true
            : 'Must start with /images/ and must not contain ".."';
        }),
    }),
    defineField({
      name: 'featured',
      title: 'Featured on Home Page',
      type: 'boolean',
      initialValue: false,
    }),
    defineField({
      name: 'finishEn',
      title: 'Finish (English)',
      type: 'string',
      validation: (rule) => rule.max(120),
    }),
    defineField({
      name: 'finishHi',
      title: 'Finish (Hindi)',
      type: 'string',
      validation: (rule) => rule.max(160),
    }),
    defineField({
      name: 'descriptionEn',
      title: 'Description (English)',
      type: 'text',
      rows: 3,
      validation: (rule) => rule.max(600),
    }),
    defineField({
      name: 'descriptionHi',
      title: 'Description (Hindi)',
      type: 'text',
      rows: 3,
      validation: (rule) => rule.max(800),
    }),
    defineField({
      name: 'sortOrder',
      title: 'Sort Order',
      type: 'number',
      description: 'Lower numbers appear first on /collection.',
      initialValue: 100,
    }),
  ],
  preview: {
    select: {
      title: 'nameEn',
      subtitle: 'code',
      media: 'image',
      category: 'category',
      purity: 'purity',
    },
    prepare({ title, subtitle, media, category, purity }) {
      return {
        title: title || 'Untitled Piece',
        subtitle: [subtitle, purity, category].filter(Boolean).join(' · '),
        media,
      };
    },
  },
});
