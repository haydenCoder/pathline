// Per-point first-Fresnel radius table helpers for spike 004.
// Geometric reference calculations on supplied/interpolated samples only:
// no propagation prediction, terrain survey, refraction measurement or
// frequency authorization is implied or claimed.

const CSV_HEADER='distance_m,elevation_m,source,label,ray_height_m,clearance_m,fresnel_radius_m,margin60_m';

function interiorSamples(result){
 if(!result||typeof result!=='object')throw new TypeError('The radius table requires an accepted analysis object.');
 const samples=result.samples;
 if(!Array.isArray(samples)||samples.length<3)throw new RangeError('The radius table requires an accepted analysis with at least one interior calculated sample.');
 const interior=samples.slice(1,-1);
 if(!interior.every(point=>Number.isFinite(point.distanceM)&&Number.isFinite(point.elevationM)))throw new RangeError('The radius table requires finite distance and elevation values on every interior calculated sample.');
 return interior;
}

export function radiusTableRows(result){
 const rows=interiorSamples(result).map(point=>({
  distanceM:point.distanceM,
  elevationM:point.elevationM,
  source:point.source||'supplied',
  label:point.label||'',
  rayHeightM:point.rayHeightM,
  clearanceM:point.clearanceM,
  fresnelRadiusM:point.radiusM,
  // Bounded 60%-Fresnel margin: how far the ray gap sits above 0.6 of the
  // first-Fresnel radius at this sample. Geometric reference only.
  margin60M:point.verticalRayGapM-0.6*point.radiusM
 }));
 // The table refuses nonfinite accepted values instead of rendering or
 // exporting purported numbers.
 for(const row of rows){
  for(const key of ['rayHeightM','clearanceM','fresnelRadiusM','margin60M']){
   if(!Number.isFinite(row[key]))throw new RangeError(`The radius table requires a finite ${key} at ${row.distanceM} m; the accepted analysis holds nonfinite values.`);
  }
 }
 return rows;
}

function requireFiniteRows(rows){
 // Kept as an explicit guard for direct CSV callers; radiusTableRows already
 // validates the same keys before rows reach this point.
 for(const row of rows){
  for(const key of ['rayHeightM','clearanceM','fresnelRadiusM','margin60M']){
   if(!Number.isFinite(row[key]))throw new RangeError(`The radius table requires a finite ${key} at ${row.distanceM} m; the accepted analysis holds nonfinite values.`);
  }
 }
 return rows;
}

export function radiusExceedingSamples(result){
 return interiorSamples(result).filter(point=>point.clearanceM<0);
}

function csvField(value){
 // Spreadsheet-prefix neutralisation: a leading apostrophe stops comma-free
 // labels from being read as formulas by native CSV readers.
 const text=String(value);
 return /^[=+\-@]/.test(text)?`'${text}`:text;
}

export function radiusTableCsv(result){
 const rows=requireFiniteRows(radiusTableRows(result));
 const lines=[CSV_HEADER];
 for(const row of rows){
  lines.push([
   String(row.distanceM),
   String(row.elevationM),
   row.source,
   csvField(row.label),
   String(row.rayHeightM),
   String(row.clearanceM),
   String(row.fresnelRadiusM),
   String(row.margin60M)
  ].join(','));
 }
 const surface=result.earthModel?'flat or mathematical effective-Earth surface':'flat surface';
 return `# Pathline per-point first-Fresnel radius table: geometric reference calculation for the selected frequency on every interior calculated sample against the ${surface}; not a terrain survey, propagation prediction, refraction measurement or frequency authorization.\n${lines.join('\n')}\n`;
}
