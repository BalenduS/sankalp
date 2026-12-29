// The rules for calling a reminder given (no database, no network). Used by index.ts and by tests/ in Node.
export const WINDOW_MIN = 60;           // a reminder is tried from its time until an hour later
export const STALE_MS = 4 * 60 * 1000;  // a try still marked 'sending' after this was cut off

export const toMin = (t) => { const [h, m] = t.split(":").map(Number); return h * 60 + m; };

// Due: it has a time, has not been given today, and its hour is open.
export const isDue = (time, givenOn, now) =>
  !!time && givenOn !== now.date && now.minutes >= toMin(time) && now.minutes - toMin(time) < WINDOW_MIN;

// phones: registered when we tried. gone: said they are no longer registered. reached: accepted it.
export function outcome({ phones, gone, reached }) {
  if (reached > 0) return "sent";       // one phone is enough: trying again would repeat it there
  return phones - gone > 0 ? "refused" : "no_phone";
}

// An earlier try exists for this reminder. May we try again?
export function mayRetry(row, nowMs) {
  if (row.status === "sent") return false;
  if (row.status === "sending") return nowMs - Date.parse(row.updated_at) > STALE_MS;
  return true;
}
