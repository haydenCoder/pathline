export const SPEED_OF_LIGHT = 299792458;

function finitePositive(value,name) {
  if (!Number.isFinite(value) || value <= 0) throw new RangeError(`${name} must be finite and positive.`);
  return value;
}
export function freeSpaceLossDb(distanceMeters,frequencyHz) {
  finitePositive(distanceMeters,'Distance');
  finitePositive(frequencyHz,'Frequency');
  return 20 * Math.log10(4 * Math.PI * distanceMeters * frequencyHz / SPEED_OF_LIGHT);
}
export function fresnelRadiusM(distanceA,distanceB,frequencyHz) {
  if (!Number.isFinite(distanceA) || !Number.isFinite(distanceB) || distanceA < 0 || distanceB < 0) throw new RangeError('Path distances must be nonnegative and finite.');
  if (distanceA + distanceB === 0) throw new RangeError('Fresnel geometry requires a nonzero path length.');
  finitePositive(frequencyHz,'Frequency');
  return Math.sqrt((SPEED_OF_LIGHT / frequencyHz) * distanceA * distanceB / (distanceA + distanceB));
}
function checkAntenna(value,side) {
  if (!Number.isFinite(value) || value < 0 || value > 1000) throw new RangeError(`Antenna height ${side} must be between 0 and 1000 metres above the supplied point.`);
}

export function analyseProfile(points,{frequencyHz,antennaLeftM = 0,antennaRightM = antennaLeftM} = {}) {
  if (!Array.isArray(points) || points.length < 2 || points.length > 4096) throw new TypeError('Supply between two and 4096 ordered elevation points.');
  finitePositive(frequencyHz,'Frequency');
  checkAntenna(antennaLeftM,'at the first endpoint');
  checkAntenna(antennaRightM,'at the second endpoint');
  let previous = null;
  for (const p of points) {
    if (!p || !Number.isFinite(p.distanceM) || !Number.isFinite(p.elevationM)) throw new TypeError('Every profile point requires finite metres.');
    if (p.distanceM < 0 || p.distanceM > 100000 || p.elevationM < -500 || p.elevationM > 9000) throw new RangeError('Profile distance or elevation is outside the bounded planning range.');
    if (previous !== null && p.distanceM <= previous) throw new RangeError('Profile distances must be strictly increasing.');
    previous = p.distanceM;
  }
  const total = points[points.length-1].distanceM;
  if (total <= 0) throw new RangeError('The path must have a nonzero distance and begin at the first endpoint.');
  const first = points[0].elevationM + antennaLeftM;
  const last = points[points.length-1].elevationM + antennaRightM;
  const computed = points.map(p => {
    const rayHeightM = first + (last-first) * (p.distanceM/total);
    const radiusM = fresnelRadiusM(p.distanceM,total-p.distanceM,frequencyHz);
    const verticalRayGapM = rayHeightM-p.elevationM;
    const clearanceM = verticalRayGapM-radiusM;
    return {...p,rayHeightM,radiusM,verticalRayGapM,clearanceM,
      fresnelFraction:radiusM === 0 ? Infinity : verticalRayGapM/radiusM};
  });
  const inner = computed.slice(1,-1);
  const critical = inner.length ? inner.reduce((worst,p) => p.fresnelFraction<worst.fresnelFraction?p:worst,inner[0]) : computed[0];
  return {model:'flat-user-profile',points:computed,totalDistanceM:total,
    referenceFreeSpaceLossDb:freeSpaceLossDb(total,frequencyHz),frequencyHz,
    antennaLeftM,antennaRightM,
    criticalPoint:critical,
    minimumClearanceM:computed.reduce((min,p)=>Math.min(min,p.clearanceM),Infinity),
    lineOfSightClear:computed.every(p=>p.verticalRayGapM>=0),
    clearanceMet60Percent:inner.length ? inner.every(p=>p.fresnelFraction >= 0.6) : null};
}

export function parseProfileCsv(text,{maxBytes = 256 * 1024,maxPoints = 4096} = {}) {
  if (typeof text !== 'string') throw new TypeError('Elevation profile must be CSV text.');
  if (new TextEncoder().encode(text).length > maxBytes) throw new RangeError('Elevation CSV exceeds the bounded 256 KiB profile size.');
  if (text.trim() === '') throw new TypeError('Elevation CSV is empty: at least two points are required.');
  const lines = text.trim().split(/\r?\n/);
  const header = lines[0].replace(/^\uFEFF/,'').split(',').map(c=>c.trim().toLowerCase());
  if (header[0] !== 'distance_m' || header[1] !== 'elevation_m' || (header.length > 2 && header[2] !== 'label')) {
    throw new TypeError('Expected distance_m,elevation_m with an optional label column.');
  }
  const rows = lines.slice(1).filter(line=>line.trim()).map((line,index)=>{
    if (index >= maxPoints) throw new RangeError('Too many elevation points for the bounded profile.');
    const parts = line.split(',');
    if (parts.length < 2 || parts.length > 3) throw new TypeError('CSV supports two metric columns and an optional comma-free label.');
    const distanceM = Number(parts[0].trim()), elevationM = Number(parts[1].trim());
    if (!parts[0].trim() || !parts[1].trim() || !Number.isFinite(distanceM) || !Number.isFinite(elevationM)) throw new TypeError('CSV distance and elevation must be finite numbers.');
    const label = (parts[2] || '').trim();
    if (label.includes(',') || new TextEncoder().encode(label).length > 80) throw new RangeError('Profile labels must be comma-free and no more than 80 UTF-8 bytes.');
    return {distanceM,elevationM,label};
  });
  if (rows.length < 2) throw new TypeError('Elevation profile needs at least two points.');
  if (rows[0].distanceM !== 0) throw new RangeError('The profile must start at zero metres.');
  if (rows.some((row,index)=>index && row.distanceM <= rows[index-1].distanceM)) throw new RangeError('Elevation distances must be strictly increasing; duplicate or reordered points are not accepted.');
  if (rows.some(row=>row.distanceM < 0 || row.distanceM > 100000 || row.elevationM < -500 || row.elevationM > 9000)) throw new RangeError('Elevation profile point is outside the bounded geometric planning range.');
  return rows;

}
