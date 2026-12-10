// The account footer's words, the same in every app (README "Account footer").

const units = ['B', 'KiB', 'MiB', 'GiB', 'TiB', 'PiB'];
const text = value => (typeof value === 'string' ? value.trim() : '');

/** The name the footer shows: the KyIdentity profile name, else the email. Never a username or ID. */
export function accountName({ name, email } = {}) {
  return text(name) || text(email);
}

/** Bytes in binary units with one decimal, as KyDrive's meter: 0 B, 1.5 KiB, 10.0 GiB. */
export function formatBytes(n) {
  let value = Number.isFinite(n) && n > 0 ? n : 0;
  let unit = 0;
  // Compare the rounded figure, so 1048575 B reads 1.0 MiB, not 1024.0 KiB.
  while (Number(value.toFixed(1)) >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return unit ? `${value.toFixed(1)} ${units[unit]}` : `${Math.floor(value)} B`;
}

/** "X of Y used" for a meter, or '' when there is no size to show. */
export function storageText(used, size) {
  return Number.isFinite(size) && size > 0 ? `${formatBytes(used)} of ${formatBytes(size)} used` : '';
}

/** The share used, 0 to 100, for the meter's fill width. */
export function storagePercent(used, size) {
  if (!(Number.isFinite(size) && size > 0 && Number.isFinite(used))) return 0;
  return Math.min(100, Math.max(0, (used / size) * 100));
}
