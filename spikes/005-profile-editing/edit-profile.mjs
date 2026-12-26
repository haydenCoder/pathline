// Bounded profile-point editing helpers for spike 005.
// Geometric reference calculations on supplied/edited synthetic profiles only:
// no propagation prediction, terrain survey, refraction measurement or
// frequency authorization is implied or claimed. An edited profile is a what-if
// working set; the imported points are kept and labelled separately and are
// never mutated by an edit.

// Matches the bounded analysis limit in spikes/001-core/path.mjs so an edited
// working set can never exceed what analyseProfile accepts.
const MAX_EDITED_POINTS = 4096;
// The editor accepts zero-or-positive elevations; imported values keep the
// wider parser bound, which the working-set validation below still enforces.
const MAX_EDITED_ELEVATION_M = 9000;
const MAX_EDITED_DISTANCE_M = 100000;

function editMode(value) {
 if (value !== 'adjust' && value !== 'add') throw new TypeError('Choose "adjust" or "add" for a bounded profile edit.');
 return value;
}

function requireFinite(value, name, message) {
 if (!Number.isFinite(value)) throw new TypeError(message);
 return value;
}

// Validates the working set with the same bounded geometry rules as the
// supplied-profile parser and analyseProfile: finite values, strictly
// increasing distances, bounded planning range, two to 4096 points.
function validateWorkingSet(points, name = 'edited working set') {
 if (!Array.isArray(points)) throw new TypeError(`Profile editing requires an array of points for the ${name}.`);
 if (points.length < 2 || points.length > MAX_EDITED_POINTS) throw new RangeError(`Profile editing requires between two and ${MAX_EDITED_POINTS} points in the ${name}.`);
 let previous = null;
 for (const p of points) {
  if (!p || typeof p !== 'object') throw new TypeError(`Every ${name} point must be an object with finite metres.`);
  requireFinite(p.distanceM, 'distance', `Every ${name} point requires a finite distance in metres.`);
  requireFinite(p.elevationM, 'elevation', `Every ${name} point requires a finite elevation; nonfinite elevations are rejected.`);
  if (p.distanceM < 0 || p.distanceM > MAX_EDITED_DISTANCE_M || p.elevationM < -500 || p.elevationM > 9000) throw new RangeError(`A ${name} point is outside the bounded geometric planning range.`);
  if (previous !== null && p.distanceM <= previous) throw new RangeError(`Edited distances must be strictly increasing; duplicate or out-of-order distances are rejected.`);
  previous = p.distanceM;
 }
 return points;
}

// Validates only the values typed into the edit controls. Edited elevations
// must be finite and zero or positive; negative or nonfinite input is rejected
// before any recalculation is attempted.
function validateEditValues(edit) {
 editMode(edit.mode);
 requireFinite(edit.distanceM, 'distance', 'Profile edit distance must be a finite number of metres.');
 requireFinite(edit.elevationM, 'elevation', 'Profile edit elevation must be a finite number of metres.');
 if (edit.distanceM < 0 || edit.distanceM > MAX_EDITED_DISTANCE_M) throw new RangeError('Profile edit distance must stay within the bounded 0 to 100000 metre planning range.');
 if (edit.elevationM < 0) throw new RangeError('Edited elevations must be zero or positive metres; negative elevations are rejected.');
 if (edit.elevationM > MAX_EDITED_ELEVATION_M) throw new RangeError('Edited elevation must stay within the bounded 0 to 9000 metre planning range.');
 return edit;
}

// Applies one bounded edit to a copy of the base points. The base array (the
// imported points, or the current working set for chained edits) is never
// mutated: a fresh array with explicit edit labels is returned.
export function applyProfileEdit(basePoints, edit) {
 if (!Array.isArray(basePoints)) throw new TypeError('Profile editing requires the imported or working points as an array.');
 const base = basePoints.map(p => ({ ...p }));
 validateWorkingSet(base, 'imported or working');
 validateEditValues(edit);
 if (base.some(p => p.edited === true && p.editKind === 'added') && edit.mode === 'add') {
  throw new RangeError('The working set already contains one added point; reset to the imported points before adding another.');
 }
 let points, changedDistanceM = edit.distanceM;
 if (edit.mode === 'adjust') {
  const index = base.findIndex(p => p.distanceM === edit.distanceM);
  if (index === -1) throw new RangeError(`No imported or working-set point sits at ${edit.distanceM} m; adjusting matches an existing point distance exactly.`);
  points = base;
  points[index] = {
   ...points[index],
   elevationM: edit.elevationM,
   edited: true,
   editKind: points[index].editKind === 'added' ? 'added' : 'adjusted'
  };
 } else {
  const index = base.findIndex(p => p.distanceM === edit.distanceM);
  if (index !== -1) throw new RangeError(`Edited distances must be strictly increasing; the working set already has a point at ${edit.distanceM} m.`);
  points = [...base, { distanceM: edit.distanceM, elevationM: edit.elevationM, label: '', edited: true, editKind: 'added' }];
  points.sort((a, b) => a.distanceM - b.distanceM);
 }
 validateWorkingSet(points, 'edited working set');
 return {
  mode: edit.mode,
  points: points.map(p => ({
   distanceM: p.distanceM,
   elevationM: p.elevationM,
   label: p.label || '',
   edited: p.edited === true,
   editKind: p.edited === true ? (p.editKind || 'adjusted') : 'imported'
  })),
  modifiedCount: points.filter(p => p.edited === true && p.editKind === 'adjusted').length,
  addedCount: points.filter(p => p.edited === true && p.editKind === 'added').length,
  changedDistanceM,
  changedElevationM: edit.elevationM
 };
}

// Reset control: fresh copies of the imported points with no edit flags, so the
// working set returns to exactly the imported values.
export function resetToImportedPoints(importedPoints) {
 if (!Array.isArray(importedPoints)) throw new TypeError('Profile editing requires the imported points as an array.');
 return importedPoints.map(p => ({ distanceM: p.distanceM, elevationM: p.elevationM, label: p.label || '' }));
}

// Builds the JSON-export label for the edited working set over the imported
// points. Every point carries an explicit edited flag and edit kind, and the
// scope statement keeps the what-if (non-survey) framing with the export.
export function editedProfileSummary(importedPoints, workingSet = null) {
 if (!Array.isArray(importedPoints)) throw new TypeError('editedProfileSummary requires the imported points array.');
 const source = workingSet ?? importedPoints;
 validateWorkingSet(importedPoints, 'imported profile');
 validateWorkingSet(source, 'working set');
 return {
  applied: workingSet !== null,
  scope: 'Bounded what-if profile editing over the imported points; edited profiles are what-if geometry, not survey data.',
  importedPointCount: importedPoints.length,
  workingSetPointCount: source.length,
  modifiedCount: source.filter(p => p.edited === true && p.editKind === 'adjusted').length,
  addedCount: source.filter(p => p.edited === true && p.editKind === 'added').length,
  points: source.map(p => ({
   distanceM: p.distanceM,
   elevationM: p.elevationM,
   label: p.label || '',
   edited: p.edited === true,
   editKind: p.edited === true ? (p.editKind || 'adjusted') : 'imported'
  }))
 };
}

// The imported values of record, verbatim, for the JSON export.
export function importedProfileSummary(importedPoints) {
 if (!Array.isArray(importedPoints)) throw new TypeError('importedProfileSummary requires the imported points array.');
 validateWorkingSet(importedPoints, 'imported profile');
 return {
  source: 'Imported profile values; retained unchanged by bounded profile editing.',
  pointCount: importedPoints.length,
  points: importedPoints.map(p => ({ distanceM: p.distanceM, elevationM: p.elevationM, label: p.label || '' }))
 };
}
