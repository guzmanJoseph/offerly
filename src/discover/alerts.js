import { filter } from "./model.js";
export function notify(j, s) {
  const a = s.settings?.alerts;
  if (!a?.enabled || j.applied || j.dismissed || j.saved || s.alert?.[j.id])
    return false;
  const time = new Intl.DateTimeFormat("en-GB", {
    timeZone: a.zone,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date());
  if (
    a.from &&
    a.until &&
    (a.from < a.until
      ? time >= a.from && time < a.until
      : time >= a.from || time < a.until)
  )
    return false;
  const matches = Object.values(s.search || {}).some(
    (x) => x.alerts && filter(j, x.filters),
  );
  return (
    filter(j, a) &&
    (matches ||
      (s.follow?.[j.domain]?.alerts && j.percent >= 75) ||
      a.company ||
      a.title ||
      a.location ||
      a.type ||
      a.score)
  );
}
