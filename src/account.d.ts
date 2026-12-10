/** The name the footer shows: the KyIdentity profile name, else the email. Never a username or ID. */
export function accountName(user?: { name?: string | null; email?: string | null }): string;
/** Bytes in binary units with one decimal, as KyDrive's meter: 0 B, 1.5 KiB, 10.0 GiB. */
export function formatBytes(n: number): string;
/** "X of Y used" for a meter, or '' when there is no size to show. */
export function storageText(used: number, size: number): string;
/** The share used, 0 to 100, for the meter's fill width. */
export function storagePercent(used: number, size: number): number;
