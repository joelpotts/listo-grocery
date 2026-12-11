/** Normalised name used for uniqueness and merging: ignores case, keeps accents (PLAN §5.3, D11). */
export const nameKey = (name: string): string =>
  name.trim().replace(/\s+/g, ' ').toLocaleLowerCase();

/** Like `nameKey` but also strips accents; for picker search only (P14). */
export const searchKey = (s: string): string => nameKey(s).normalize('NFD').replace(/\p{M}/gu, '');
