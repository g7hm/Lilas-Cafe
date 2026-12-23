// Relative to the page so images resolve whether the site is served from a
// domain root, a sub-folder, or opened straight from disk.
const isRemoteImage = (name: string) => /^https?:\/\//i.test(name);

export const img = (name: string, width: number): string =>
  isRemoteImage(name) ? name : `images/${name}-${width}.webp`;

export const imgSrcSet = (name: string, widths: number[]): string | undefined =>
  isRemoteImage(name) ? undefined : widths.map((w) => `${img(name, w)} ${w}w`).join(', ');
