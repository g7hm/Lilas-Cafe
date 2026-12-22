export const img = (name: string, width: number): string => `/images/${name}-${width}.webp`;

export const imgSrcSet = (name: string, widths: number[]): string =>
  widths.map((w) => `${img(name, w)} ${w}w`).join(', ');
