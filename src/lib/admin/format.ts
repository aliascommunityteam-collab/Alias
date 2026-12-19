const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function parts(iso: string) {
  const d = new Date(iso);
  const hours = d.getUTCHours();
  return {
    month: MONTHS[d.getUTCMonth()] ?? "",
    day: d.getUTCDate(),
    year: d.getUTCFullYear(),
    time: `${hours % 12 === 0 ? 12 : hours % 12}:${String(d.getUTCMinutes()).padStart(2, "0")} ${hours < 12 ? "AM" : "PM"}`,
  };
}

// All times are formatted in UTC so the server and the browser print the same text.

/** "Dec 16, 2026" */
export function formatDate(iso: string): string {
  const p = parts(iso);
  return `${p.month} ${p.day}, ${p.year}`;
}

/** "Dec 16, 11:55 PM" */
export function formatShort(iso: string): string {
  const p = parts(iso);
  return `${p.month} ${p.day}, ${p.time}`;
}

/** "Dec 16, 2026 · 11:55 PM UTC" */
export function formatFull(iso: string): string {
  const p = parts(iso);
  return `${p.month} ${p.day}, ${p.year} · ${p.time} UTC`;
}

/** "11:55 PM" */
export function formatTime(iso: string): string {
  return parts(iso).time;
}

export function formatNumber(n: number): string {
  return String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export function initials(alias: string): string {
  return alias.slice(0, 2).toUpperCase();
}
