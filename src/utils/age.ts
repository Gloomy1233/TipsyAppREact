/**
 * Strangers meet at somebody's home, so grown-ups only. The stores are told the
 * same. The rules hold this too: firebase/firestore.rules.
 */
export const MIN_AGE = 18;

/** Birth dates are stored as noon UTC of the day, so they never shift with the time zone. */
export const birthDateOf = (day: Date): number =>
  Date.UTC(day.getFullYear(), day.getMonth(), day.getDate(), 12);

export function ageOn(birthDate: number, now: number = Date.now()): number {
  const b = new Date(birthDate);
  const d = new Date(now);
  const hadBirthday =
    d.getUTCMonth() > b.getUTCMonth() ||
    (d.getUTCMonth() === b.getUTCMonth() && d.getUTCDate() >= b.getUTCDate());
  return d.getUTCFullYear() - b.getUTCFullYear() - (hadBirthday ? 0 : 1);
}
