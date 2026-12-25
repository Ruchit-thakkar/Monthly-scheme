export const MONTHS = [
  { value: 1, label: "January", short: "Jan" },
  { value: 2, label: "February", short: "Feb" },
  { value: 3, label: "March", short: "Mar" },
  { value: 4, label: "April", short: "Apr" },
  { value: 5, label: "May", short: "May" },
  { value: 6, label: "June", short: "Jun" },
  { value: 7, label: "July", short: "Jul" },
  { value: 8, label: "August", short: "Aug" },
  { value: 9, label: "September", short: "Sep" },
  { value: 10, label: "October", short: "Oct" },
  { value: 11, label: "November", short: "Nov" },
  { value: 12, label: "December", short: "Dec" },
] as const;

export const DEFAULT_CONTRIBUTION_AMOUNT = 500;
export const MAX_SELECTABLE_YEAR = 2050;

export function resolveDefaultMemberAmount(
  value: number | string | null | undefined
): number {
  const num = Number(value);
  if (Number.isFinite(num) && num > 0) {
    return num;
  }
  return DEFAULT_CONTRIBUTION_AMOUNT;
}

/**
 * Formats a member name to Title Case: trims outer whitespace, collapses
 * repeated internal spaces, and capitalizes only the first letter of each word.
 * e.g. "rahul patel" -> "Rahul Patel", "RAHUL PATEL" -> "Rahul Patel"
 */
export function formatMemberName(name: string | null | undefined): string {
  if (!name) return "";
  return name
    .trim()
    .replace(/\s+/g, " ")
    .toLowerCase()
    .replace(/\b\p{L}/gu, (char) => char.toUpperCase());
}

export function getMonthLabel(month: number): string {
  return MONTHS.find((m) => m.value === month)?.label ?? `Month ${month}`;
}

export function getMonthShortLabel(month: number): string {
  return MONTHS.find((m) => m.value === month)?.short ?? `M${month}`;
}

export function getCurrentPeriod(): { month: number; year: number } {
  const now = new Date();
  return {
    month: now.getMonth() + 1,
    year: now.getFullYear(),
  };
}

export function getYearOptions(extraYears: number[] = []): number[] {
  const currentYear = new Date().getFullYear();
  const minYear = Math.min(currentYear - 3, 2024);
  const maxYear = Math.max(MAX_SELECTABLE_YEAR, currentYear + 2);
  const years = new Set<number>();
  for (let y = minYear; y <= maxYear; y++) {
    years.add(y);
  }
  for (const y of extraYears) {
    if (y >= 2000 && y <= 2100) years.add(y);
  }
  return Array.from(years).sort((a, b) => a - b);
}

export function formatINR(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return "₹0";
  const hasDecimals = Math.abs(num % 1) > 0.001;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatDate(dateString: string | null | undefined): string {
  if (!dateString) return "—";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

export function toDateInputValue(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function dateInputToISOString(dateValue: string): string {
  if (!dateValue) return new Date().toISOString();
  const [y, m, d] = dateValue.split("-").map(Number);
  if (!y || !m || !d) return new Date().toISOString();
  return new Date(y, m - 1, d, 12, 0, 0).toISOString();
}

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}
