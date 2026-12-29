/**
 * Shob delivery date "Asia/Dhaka" er calendar date, kintu Date object hishabe UTC midnight e rakha.
 * (2026-12-05 mane Date.UTC(2026, 11, 5)). Ete server UTC te chalaleo date vul hoy na,
 * ar getUTCDay() diye weekday shothik pawa jay.
 */
export const DAY = 86400000;
const TZ = "Asia/Dhaka";

export const utcDate = (y, m, d) => new Date(Date.UTC(y, m - 1, d));

// Dhaka er ekhonkar date ar din er koto minute (cutoff check er jonno)
export const dhakaNow = () => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(new Date());
  const get = (type) => Number(parts.find((p) => p.type === type).value);
  return {
    date: utcDate(get("year"), get("month"), get("day")),
    minutes: get("hour") * 60 + get("minute"),
  };
};

export const today = () => dhakaNow().date;
export const addDays = (d, n) => new Date(d.getTime() + n * DAY);

// "2026-12-05" -> Date, vul tarikh hole null
export const parseDateOnly = (str) => {
  const [y, m, d] = String(str).split("-").map(Number);
  const dt = utcDate(y, m, d);
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return dt;
};

export const formatDateOnly = (d) => d.toISOString().slice(0, 10);

// Month helpers. key = "2026-12"
export const isValidMonthKey = (s) => /^\d{4}-(0[1-9]|1[0-2])$/.test(String(s));
export const monthKey = (d) => d.toISOString().slice(0, 7);
export const monthStart = (key) => {
  const [y, m] = key.split("-").map(Number);
  return utcDate(y, m, 1);
};
export const monthEnd = (key) => {
  const [y, m] = key.split("-").map(Number);
  return new Date(Date.UTC(y, m, 0)); // porer mash er 0 tarikh = ei masher shesh din
};
export const nextMonthKey = (key) => monthKey(addDays(monthEnd(key), 1));

export const eachDay = (from, to) => {
  const out = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
};

export const toMinutes = (hhmm) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};