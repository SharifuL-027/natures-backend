import { DAY } from "./date.js";

const sameDay = (a, b) => a.getTime() === b.getTime();

/**
 * Ei subscription ei din e delivery pabe kina (schedule, start/end, pause, skip dekhe).
 * Payment ar status ekhane check hoy na, seta alada.
 * `d` obosshoi utils/date.js er moto UTC-midnight Date.
 */
export const runsOn = (sub, d) => {
  if (d < sub.startDate) return false;
  if (sub.endDate && d > sub.endDate) return false;

  const pause = sub.pause;
  if (pause?.from && d >= pause.from && (!pause.to || d <= pause.to)) return false;

  if (sub.skipDates?.some((s) => sameDay(s, d))) return false;

  const { frequency, daysOfWeek } = sub.schedule;
  if (frequency === "daily") return true;
  if (frequency === "alternate") return Math.round((d - sub.startDate) / DAY) % 2 === 0;
  return daysOfWeek.includes(d.getUTCDay()); // weekly / custom
};