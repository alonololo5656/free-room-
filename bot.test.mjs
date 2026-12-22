// Run: node bot.test.mjs
import assert from 'node:assert/strict';
import { flatten, overLimit, suspiciousNames, findTeachers, teacherInfo } from './bot.mjs';

const c = (id, by, at) => ({ id, by, at });
// Firebase returns numeric hour keys as an array with holes
const list = flatten([null, { r1: c('a', 'דנה', 3), r2: c('a', 'דנה', 1), r3: c('b', 'רון', 5) }, { r4: c('a', 'דנה', 2), r5: c('x', 'רון', 6), r6: c('y', 'רון', 7) }]);

assert.equal(list.length, 6);
assert.deepEqual(overLimit(list).map(x => x.room), ['r1']); // dana keeps her two earliest (r2, r4)
assert.deepEqual(suspiciousNames(list), [{ name: 'רון', count: 3, ids: 3 }]);
assert.deepEqual(overLimit(flatten(null)), []);

// teachers
const data = {
  subjects: { 'ושדי סיוון': ['מתמטיקה', 'מתמטיקה מואצת'], 'בן-נון רותם': ['היסטוריה'], 'כהן מירב': ['ערבית'], 'כהן דנה': ['אנגלית'] },
  days: { '2026-12-22': { hours: {
    1: { start: '08:15', end: '09:00', teachers: { 'ושדי סיוון': 'ט1 104', 'מרום ליהי': null } },
    2: { start: '09:00', end: '09:45', teachers: {} },
    3: { start: '10:00', end: '10:45', teachers: { 'ושדי סיוון': 'יב3 333' } } } } },
};
assert.deepEqual(findTeachers(data, 'סיוון'), ['ושדי סיוון']);
assert.deepEqual(findTeachers(data, 'בן נון'), ['בן-נון רותם']); // dash ignored
assert.deepEqual(findTeachers(data, 'כהן'), ['כהן דנה', 'כהן מירב']); // several -> all of them
assert.deepEqual(findTeachers(data, 'ליהי'), ['מרום ליהי']); // known only from the hours
assert.deepEqual(findTeachers(data, '  '), []);

const info = (name, hm) => teacherInfo(data, name, '2026-12-22', hm);
assert.equal(info('ושדי סיוון', '08:30'),
  '👤 ושדי סיוון\n📚 מלמד/ת: מתמטיקה, מתמטיקה מואצת\n📍 עכשיו: ט1 104 (שעה 1, עד 09:00)\n⏭️ הבא היום: שעה 3 (10:00), יב3 333');
assert.match(info('ושדי סיוון', '09:10'), /עכשיו: לא בשיעור\n⏭️ הבא היום: שעה 3/); // free hour
assert.doesNotMatch(info('ושדי סיוון', '11:00'), /הבא היום/); // done for the day
assert.match(info('מרום ליהי', '08:30'), /מקצוע: לא ידוע[\s\S]*עכשיו: בלי חדר קבוע/);
assert.match(teacherInfo(data, 'כהן מירב', '2026-12-25', '10:00'), /ערבית\n📍 עכשיו: לא בשיעור$/); // a day with no timetable
console.log('bot ok');
