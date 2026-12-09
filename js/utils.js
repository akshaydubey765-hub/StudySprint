export const SUBJECT_PALETTE = [
  "#8B5CF6",
  "#60A5FA",
  "#2DD4BF",
  "#F472B6",
  "#FBBF24",
  "#A78BFA",
  "#38BDF8",
  "#FB7185",
];

const shortDateFormatter = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
});

const longDateFormatter = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
});

export function toISODate(date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function parseISODate(value) {
  if (!isValidISODate(value)) return null;
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function isValidISODate(value) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return (
    date.getFullYear() === year &&
    date.getMonth() === month - 1 &&
    date.getDate() === day
  );
}

export function addDays(date, amount) {
  const next = new Date(date);
  next.setDate(next.getDate() + amount);
  return next;
}

export function createId(prefix = "id") {
  if (window.crypto?.randomUUID) return `${prefix}-${window.crypto.randomUUID()}`;
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export function pluralize(count, singular, plural = `${singular}s`) {
  return `${count} ${count === 1 ? singular : plural}`;
}

export function confidencePips(confidence) {
  const rating = Math.max(0, Math.min(5, Number(confidence) || 0));
  return Array.from({ length: 5 }, (_, index) => (
    `<span class="${index < rating ? "is-filled" : ""}"></span>`
  )).join("");
}

export function formatDuration(minutes) {
  const total = Math.round(Number(minutes) || 0);
  const hours = Math.floor(total / 60);
  const remainder = total % 60;
  if (hours && remainder) return `${hours}h ${remainder}m`;
  if (hours) return `${hours}h`;
  return `${remainder}m`;
}

export function formatDate(value) {
  const date = parseISODate(value);
  return date ? shortDateFormatter.format(date) : "—";
}

export function formatLongDate(value) {
  const date = parseISODate(value);
  return date ? longDateFormatter.format(date) : "—";
}

export function formatRelativeDate(value) {
  const today = toISODate(new Date());
  const yesterday = toISODate(addDays(new Date(), -1));
  if (value === today) return "Today";
  if (value === yesterday) return "Yesterday";
  return formatDate(value);
}

export function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, (character) => {
    const entities = {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#039;",
    };
    return entities[character];
  });
}

export function getSubjectColor(subject) {
  const value = String(subject ?? "");
  let hash = 0;
  for (let index = 0; index < value.length; index += 1) {
    hash = (hash * 31 + value.charCodeAt(index)) >>> 0;
  }
  return SUBJECT_PALETTE[hash % SUBJECT_PALETTE.length];
}

export function getSubjectColorMap(subjects) {
  const unique = [...new Set(subjects.filter(Boolean))].sort((a, b) =>
    a.localeCompare(b),
  );
  const map = new Map();
  unique.forEach((subject, index) => {
    map.set(subject, SUBJECT_PALETTE[index % SUBJECT_PALETTE.length]);
  });
  return map;
}

export function getSubjectInitial(subject) {
  return String(subject ?? "?").trim().charAt(0).toUpperCase() || "?";
}

export function refreshIcons() {
  if (window.lucide?.createIcons) {
    window.lucide.createIcons({ attrs: { "stroke-width": 1.9 } });
  }
}
