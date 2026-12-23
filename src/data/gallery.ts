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
    id: 'https://i.pinimg.com/736x/13/d8/dc/13d8dc6dd79e1f49dc00f653c2ec29f4.jpg',
    alt: 'Soft pink banquette and floral installation in a light-filled café',
    caption: 'A room in bloom',
    note: 'Soft colour and flowers overhead',
    widths: [736],
  },
  {
    id: 'gallery-3',
    alt: 'An iced latte resting on a pink slatted café chair',
    caption: 'Pink chair, iced latte',
    note: 'Afternoon light, around three o’clock',
    widths: [640, 1000],
  },
  {
    id: 'https://i.pinimg.com/736x/08/35/6a/08356ad1c6284ea06495657470f68647.jpg',
    alt: 'Lavender walls, marble counter and pastry case in a Parisian-style bakery',
    caption: 'The pastry counter',
    note: 'Lavender walls and a marble finish',
    widths: [736],
  },
  {
    id: 'gallery-5',
    alt: 'White bistro chairs and marble tables beneath a canopy of pink blossom',
    caption: 'The blossom room',
    note: 'Where the long lunches happen',
    widths: [640, 1000],
  },
];
