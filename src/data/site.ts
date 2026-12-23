export const SITE = {
  name: 'Lilas',
  tagline: 'Café & pâtisserie',
  address: {
    line1: '18 Ledbury Mews North',
    line2: 'Notting Hill, London W11 2AH',
  },
  email: 'hello@lilascafe.co.uk',
  phone: '+44 20 7946 0818',
  phoneHref: 'tel:+442079460818',
  mapsUrl:
    'https://www.google.com/maps/search/?api=1&query=18+Ledbury+Mews+North+Notting+Hill+London+W11+2AH',
  socials: [
    { label: 'Instagram', href: 'https://www.instagram.com/' },
    { label: 'Pinterest', href: 'https://www.pinterest.com/' },
    { label: 'TikTok', href: 'https://www.tiktok.com/' },
  ],
  maker: { name: 'Goutham', href: 'https://github.com/g7hm' },
} as const;

export type DayHours = {
  key: string;
  days: string;
  short: string;
  open: number; // minutes from midnight
  close: number;
  openLabel: string;
  closeLabel: string;
};

/** Index 0 = Monday … 6 = Sunday, matching our London opening hours. */
export const HOURS: DayHours[] = [
  {
    key: 'weekday',
    days: 'Monday – Friday',
    short: 'Mon – Fri',
    open: 7 * 60 + 30,
    close: 18 * 60,
    openLabel: '7:30am',
    closeLabel: '6pm',
  },
  {
    key: 'saturday',
    days: 'Saturday',
    short: 'Saturday',
    open: 8 * 60,
    close: 19 * 60,
    openLabel: '8am',
    closeLabel: '7pm',
  },
  {
    key: 'sunday',
    days: 'Sunday',
    short: 'Sunday',
    open: 8 * 60 + 30,
    close: 17 * 60,
    openLabel: '8:30am',
    closeLabel: '5pm',
  },
];

// Kept in page order so the navbar underline moves left → right as you scroll.
export const NAV_LINKS = [
  { label: 'About', id: 'story' },
  { label: 'Menu', id: 'menu' },
  { label: 'Our Space', id: 'space' },
  { label: 'Journal', id: 'journal' },
] as const;

export const RESERVATION_TIMES = [
  '08:00',
  '08:30',
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30',
  '13:00',
  '13:30',
  '14:00',
  '14:30',
  '15:00',
  '15:30',
  '16:00',
  '16:30',
  '17:00',
  '17:30',
] as const;

export const RESERVATION_OCCASIONS = [
  'Just because',
  'Birthday',
  'Anniversary',
  'Catch-up with friends',
  'The Lilac Hour',
  'Something else',
] as const;
