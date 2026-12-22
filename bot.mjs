// Logic shared by the bot (worker/worker.js) and its test (bot.test.mjs): claim limits and teacher lookup.

export const MAX_PER_DAY = 2; // keep in sync with index.html

// claims of one day ({hour: {room: {by,id,at}}}, Firebase may return an array) -> flat list
export const flatten = day => Object.entries(day || {}).flatMap(([hour, rooms]) =>
  Object.entries(rooms || {}).map(([room, c]) => ({ hour, room, ...c })));

// claims to remove: everything after a person's first MAX_PER_DAY (by time) that day
export function overLimit(list) {
  const byId = Object.groupBy(list, c => c.id);
  return Object.values(byId).flatMap(cs => cs.sort((a, b) => a.at - b.at).slice(MAX_PER_DAY));
}

// same name under several ids with too many rooms total: probably dodging the limit, a human should look
export function suspiciousNames(list) {
  return Object.entries(Object.groupBy(list, c => c.by))
    .filter(([, cs]) => new Set(cs.map(c => c.id)).size > 1 && cs.length > MAX_PER_DAY)
    .map(([name, cs]) => ({ name, count: cs.length, ids: new Set(cs.map(c => c.id)).size }));
}

// ---------- teachers (/teacher <name>) ----------
// every typed word must appear somewhere in the name, ignoring quotes/dashes/parentheses (same as teacher.html)
const norm = s => s.replace(/["'׳״\-()]/g, ' ').replace(/\s+/g, ' ').trim();
export function findTeachers(data, query) {
  const words = norm(query).split(' ').filter(Boolean);
  if (!words.length) return [];
  const names = new Set(Object.keys(data.subjects ?? {}));
  for (const d of Object.values(data.days)) for (const h of Object.values(d.hours ?? {})) for (const n of Object.keys(h.teachers ?? {})) names.add(n);
  const hits = [...names].filter(n => words.every(w => norm(n).includes(w))).sort((a, b) => a.localeCompare(b, 'he'));
  const exact = hits.find(n => norm(n) === norm(query));
  return exact ? [exact] : hits;
}

// reply for one teacher: their subjects, and where they are now on `date` at `hm` ("HH:MM", Israel time)
export function teacherInfo(data, name, date, hm) {
  const lines = [`👤 ${name}`];
  const subjects = data.subjects?.[name];
  lines.push(subjects?.length ? `📚 מלמד/ת: ${subjects.join(', ')}` : '📚 מקצוע: לא ידוע (מופיע/ה רק בשינויים)');
  const hours = data.days[date]?.hours ?? {};
  const keys = Object.keys(hours).sort((a, b) => a - b);
  const room = r => r ?? 'בלי חדר קבוע';
  const cur = keys.find(k => hours[k].start <= hm && hm < hours[k].end);
  if (cur && name in hours[cur].teachers) lines.push(`📍 עכשיו: ${room(hours[cur].teachers[name])} (שעה ${cur}, עד ${hours[cur].end})`);
  else lines.push('📍 עכשיו: לא בשיעור');
  const next = keys.find(k => hours[k].start > hm && name in hours[k].teachers);
  if (next) lines.push(`⏭️ הבא היום: שעה ${next} (${hours[next].start}), ${room(hours[next].teachers[name])}`);
  return lines.join('\n');
}
