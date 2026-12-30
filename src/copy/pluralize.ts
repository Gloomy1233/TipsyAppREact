/** "1 guest", "3 guests". English only: another language brings its own. */
export const pluralize = (n: number, singular: string, plural?: string) =>
  `${n} ${n === 1 ? singular : (plural ?? `${singular}s`)}`;
