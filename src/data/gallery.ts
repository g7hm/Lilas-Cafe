export type GalleryImage = {
  id: string;
  alt: string;
  caption: string;
  note: string;
  widths: number[];
};

export const GALLERY: GalleryImage[] = [
  {
    id: 'gallery-1',
    alt: 'Arched windows, hanging palms and a long sunlit dining room at Lilas',
    caption: 'The long room',
    note: 'Arched windows and soft morning light',
    widths: [960, 1600],
  },
  {
    id: 'gallery-2',
    alt: 'Blush-pink panelling and a sage-green staircase inside the café',
    caption: 'Up the little stairs',
    note: 'Our quiet nook for long catch-ups',
    widths: [640, 1000],
  },
  {
    id: 'gallery-3',
    alt: 'An iced latte resting on a pink slatted café chair',
    caption: 'Pink chair, iced latte',
    note: 'Afternoon light, around three o’clock',
    widths: [640, 1000],
  },
  {
    id: 'gallery-4',
    alt: 'A mural of sweeping pastel arches in teal, cream and terracotta',
    caption: 'The archway mural',
    note: 'Painted by local artist Mina Rowe',
    widths: [640, 1000],
  },
  {
    id: 'gallery-5',
    alt: 'White bistro chairs and marble tables beneath a canopy of pink blossom',
    caption: 'The blossom room',
    note: 'Where the long lunches happen',
    widths: [640, 1000],
  },
];
