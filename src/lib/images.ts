// Relative to the page so images resolve whether the site is served from a
// domain root, a sub-folder, or opened straight from disk.
export const img = (name: string, width: number): string => `images/${name}-${width}.webp`;

export const imgSrcSet = (name: string, widths: number[]): string =>
  widths.map((w) => `${img(name, w)} ${w}w`).join(', ');
