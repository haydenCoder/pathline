// Worst-clearance summary helpers for spike 003.
// Geometric reference calculations on supplied/interpolated samples only:
// no propagation prediction, terrain survey, refraction measurement or
// frequency authorization is implied or claimed.

const CSV_HEADER = 'role,distance_m,elevation_m,source,label,ray_height_m,fresnel_radius_m,vertical_ray_gap_m,clearance_m,fresnel_fraction';

function interiorSamples(result,name='accepted analysis'){
 if(!result||typeof result!=='object')throw new TypeError(`Worst-clearance export requires an ${name} object.`);
 const samples=result.samples;
 if(!Array.isArray(samples)||samples.length<3)throw new RangeError(`Worst-clearance export requires an ${name} with at least one interior calculated sample.`);
 return samples.slice(1,-1);
}

function requireWorstSample(result){
 const interior=interiorSamples(result);
 if(!result.worstClearancePoint)throw new RangeError('Worst-clearance export requires a bound worst interior calculated sample; this accepted analysis has none.');
 // Match by value: consumers may pass a structurally reconstructed analysis.
 const matched=interior.find(sample=>sample.distanceM===result.worstClearancePoint.distanceM
  &&sample.clearanceM===result.worstClearancePoint.clearanceM
  &&sample.fresnelFraction===result.worstClearancePoint.fresnelFraction);
 if(!matched)throw new RangeError('The worst-clearance sample is not an interior calculated sample of the accepted analysis.');
 return matched;
}

function numeric(value,name){
 if(!Number.isFinite(value))throw new RangeError(`Worst-clearance export requires a finite ${name}.`);
 return value;
}

function csvField(value){
 // Spreadsheet-prefix neutralisation: a leading apostrophe stops
 // comma-free labels from being read as formulas by native CSV readers.
 const text=String(value);
 return /^[=+\-@]/.test(text)?`'${text}`:text;
}

function row(role,point){
 return {
  role,
  distanceM:point.distanceM,
  elevationM:point.elevationM,
  source:point.source||'supplied',
  label:point.label||'',
  rayHeightM:point.rayHeightM,
  fresnelRadiusM:point.radiusM,
  verticalRayGapM:point.verticalRayGapM,
  clearanceM:point.clearanceM,
  fresnelFraction:point.fresnelFraction
 };
}

export function worstClearanceRows(result){
 const worst=requireWorstSample(result);
 const rows=[row('worst-clearance',worst)];
 const critical=result.criticalPoint;
 if(critical&&critical.distanceM!==worst.distanceM)rows.push(row('fraction-critical',critical));
 return rows;
}

export function worstClearanceCsv(result){
 const interior=interiorSamples(result,'accepted analysis with interior calculated samples');
 if(!result.worstClearancePoint)throw new RangeError('Worst-clearance export requires a bound worst interior calculated sample; this accepted analysis has none.');
 // Validate the reported sample's numbers first so nonfinite values are named
 // directly instead of surfacing as an interior-match failure.
 numeric(result.worstClearancePoint.distanceM,'worst-sample distance');
 numeric(result.worstClearancePoint.elevationM,'worst-sample elevation');
 numeric(result.worstClearancePoint.rayHeightM,'worst-sample ray height');
 numeric(result.worstClearancePoint.radiusM,'worst-sample Fresnel radius');
 numeric(result.worstClearancePoint.verticalRayGapM,'worst-sample ray gap');
 numeric(result.worstClearancePoint.clearanceM,'worst-sample clearance');
 const worst=requireWorstSample(result);
 const lines=[CSV_HEADER];
 for(const point of rowsOf(result)){
  numeric(point.distanceM,`${point.role} distance`);
  numeric(point.clearanceM,`${point.role} clearance`);
  numeric(point.fresnelRadiusM,`${point.role} Fresnel radius`);
  lines.push([
   point.role,
   String(point.distanceM),
   String(point.elevationM),
   point.source,
   csvField(point.label),
   String(point.rayHeightM),
   String(point.fresnelRadiusM),
   String(point.verticalRayGapM),
   String(point.clearanceM),
   point.fresnelFraction===Infinity?'Infinity':String(point.fresnelFraction)
  ].join(','));
 }
 const worstShare=interior.filter(sample=>sample.distanceM===worst.distanceM).length;
 if(worstShare!==1)throw new RangeError('Worst-clearance export requires exactly one interior calculated sample at the reported distance.');
 return `# Pathline worst-clearance summary: geometric reference calculation on the accepted supplied/interpolated samples; not a terrain survey, propagation prediction, refraction measurement, obstruction survey or frequency authorization.\n${lines.join('\n')}\n`;
}

function rowsOf(result){
 return worstClearanceRows(result);
}
