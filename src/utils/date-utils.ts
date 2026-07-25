export const compareDates = (first: Date, second: Date): number =>
  first.getTime() - second.getTime();

export function formatDate(date: Date, locale = "pt-BR"): string {
  return date.toLocaleString(locale);
}
