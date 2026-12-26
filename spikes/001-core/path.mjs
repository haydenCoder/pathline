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
function resampleAlongSegments(points,step,limit) {
  if (!Number.isFinite(step) || step <= 0) throw new RangeError('Sampling step must be finite and positive.');
  if (!Number.isInteger(limit) || limit < 2 || limit > 16384) throw new RangeError('Analysis sample limit must be an integer from 2 to 16384.');
  let needed=1;
  for(let i=1;i<points.length;i++)needed+=Math.ceil((points[i].distanceM-points[i-1].distanceM)/step);
  if(needed>limit)throw new RangeError('Sampling would exceed the bounded 16384-point analysis limit. Increase the target step.');
  const result=[{...points[0],source:'supplied',interpolated:false}];
  for(let i=1;i<points.length;i++){
   const from=points[i-1],to=points[i],span=to.distanceM-from.distanceM,divisions=Math.ceil(span/step);
   for(let part=1;part<=divisions;part++){
    if(part===divisions){result.push({...to,source:'supplied',interpolated:false});continue;}
    const fraction=part/divisions;
    result.push({distanceM:from.distanceM+span*fraction,elevationM:from.elevationM+(to.elevationM-from.elevationM)*fraction,label:'',source:'interpolated',interpolated:true});
   }
  }
  return result;
}

export function analyseProfile(points,{frequencyHz,antennaLeftM = 0,antennaRightM = antennaLeftM,samplingStepM,maxAnalysisSamples = 16384,effectiveEarthRadiusFactor = null} = {}) {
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
  if(effectiveEarthRadiusFactor!==null && (!Number.isFinite(effectiveEarthRadiusFactor)||effectiveEarthRadiusFactor<1||effectiveEarthRadiusFactor>2))throw new RangeError('The bounded effective-Earth radius factor must be from 1 to 2, or null for the flat model.');
  const earthModel=effectiveEarthRadiusFactor===null?null:{kFactor:effectiveEarthRadiusFactor,earthRadiusM:effectiveEarthRadiusFactor*6_371_000,approximation:'Positive parabolic effective-height bulge x(D-x)/(2*a_e) relative to the straight endpoint chord.'};
  // This is a mathematical transformation of the supplied profile, not measured
  // terrain or atmospheric refraction. Raw supplied elevation_m is retained.
  const surface=p=>{const earthBulgeM=earthModel?p.distanceM*(total-p.distanceM)/(2*earthModel.earthRadiusM):0;return {...p,earthBulgeM,effectiveElevationM:p.elevationM+earthBulgeM};};
  const first=points[0].elevationM+antennaLeftM;
   const last=points[points.length-1].elevationM+antennaRightM;
   const geometry=p=>({rayHeightM:first+(last-first)*(p.distanceM/total),radiusM:fresnelRadiusM(p.distanceM,total-p.distanceM,frequencyHz)});
   const measure=p=>{const point=surface(p),{rayHeightM,radiusM}=geometry(p),verticalRayGapM=rayHeightM-point.effectiveElevationM,clearanceM=verticalRayGapM-radiusM;return {...point,rayHeightM,radiusM,verticalRayGapM,clearanceM,fresnelFraction:radiusM===0?Infinity:verticalRayGapM/radiusM};};
   const computed=points.map(measure);
   const sampled=samplingStepM===undefined?points.map(point=>({...point,source:'supplied',interpolated:false})):resampleAlongSegments(points,samplingStepM,maxAnalysisSamples);
   const samples=sampled.map(measure),inner=samples.slice(1,-1);
   const critical=inner.length?inner.reduce((worst,p)=>p.fresnelFraction<worst.fresnelFraction?p:worst,inner[0]):samples[0];
   // Worst metre-based clearance over interior calculated samples only. This is
   // a geometric reference summary of the accepted samples, not a field survey,
   // a propagation prediction or an obstruction measurement.
   const worstClearancePoint=inner.length?inner.reduce((worst,p)=>p.clearanceM<worst.clearanceM?p:worst,inner[0]):null;
   return {model:earthModel?'effective-earth-radius-profile':'flat-user-profile',earthModel,points:computed,samples,totalDistanceM:total,
     suppliedPointCount:points.length,analysedSampleCount:samples.length,interpolatedSampleCount:samples.length-points.length,
     samplingStepM:samplingStepM??null,profileSampling:samplingStepM===undefined?'supplied-vertices-only':'piecewise-linear-segment-resampling',
     referenceFreeSpaceLossDb:freeSpaceLossDb(total,frequencyHz),frequencyHz,
     antennaLeftM,antennaRightM,
     criticalPoint:critical,
     worstClearancePoint,
     minimumClearanceM:samples.reduce((min,p)=>Math.min(min,p.clearanceM),Infinity),
     lineOfSightClear:computed.every(p=>p.verticalRayGapM>=0),
     clearanceMet60Percent:inner.length?inner.every(p=>p.fresnelFraction>=0.6):null};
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


// Compare exactly two explicitly selected frequencies. Terrain, endpoints and
// user-supplied/interpolated distances are retained; frequency changes only
// the existing Fresnel and free-space calculations, not coverage claims.
export function analyseFrequencyPair(points,{frequencyHz,comparisonFrequencyHz,...options}={}) {
 finitePositive(frequencyHz,'Frequency');
 finitePositive(comparisonFrequencyHz,'Comparison frequency');
 if(frequencyHz===comparisonFrequencyHz)throw new RangeError('The two comparison frequencies must be different.');
 const primary=analyseProfile(points,{...options,frequencyHz});
 const comparison=analyseProfile(points,{...options,frequencyHz:comparisonFrequencyHz});
 return {model:primary.earthModel?'effective-earth-radius-frequency-comparison':'flat-user-profile-frequency-comparison',earthModel:primary.earthModel,primary,comparison,
  comparisonMetrics:{
   freeSpaceLossDeltaDb:comparison.referenceFreeSpaceLossDb-primary.referenceFreeSpaceLossDb,
   minimumClearanceDeltaM:comparison.minimumClearanceM-primary.minimumClearanceM
   }};
   }

   // Search only the antenna heights above the supplied endpoints. The terrain,
   // point elevations and frequency are unchanged; this is not a structural tower
   // calculation, a terrain survey or permission to install an antenna.
   export function solveAntennaHeightForClearance(points,{frequencyHz,antennaLeftM=0,antennaRightM=antennaLeftM,mode='both',targetFresnelFraction=.6,searchCeilingM=1000,...options}={}) {
   if(!['both','left','right'].includes(mode))throw new TypeError('Choose both, left or right for antenna-height adjustment.');
   if(!Number.isFinite(targetFresnelFraction)||targetFresnelFraction<0||targetFresnelFraction>2)throw new RangeError('Target Fresnel fraction must be a finite number from 0 to 2.');
   if(!Number.isFinite(searchCeilingM)||searchCeilingM<0||searchCeilingM>1000)throw new RangeError('Height search ceiling must be a finite value from 0 to 1000 metres above each supplied endpoint.');
   const toleranceMeters=.001;
   const evaluate=(left,right)=>analyseProfile(points,{...options,frequencyHz,antennaLeftM:left,antennaRightM:right});
   const baseline=evaluate(antennaLeftM,antennaRightM);
   const metadata={model:baseline.earthModel?'effective-earth-antenna-height-search':'flat-antenna-height-search',searchMethod:'monotonic-bisection',mode,searchCeilingM,targetFresnelFraction,heightToleranceMeters:toleranceMeters,
   earthModel:baseline.earthModel,originalAntennaLeftM:antennaLeftM,originalAntennaRightM:antennaRightM,
   baseMinimumClearanceM:baseline.minimumClearanceM,totalDistanceM:baseline.totalDistanceM,frequencyHz};
   const unavailable=status=>({...metadata,status,additionalLeftM:null,additionalRightM:null,
   requiredLeftM:null,requiredRightM:null,additionalHeightM:null,evaluatedMinimumClearanceM:null,
   limitation:'Computed antenna heights above supplied endpoints only. No structural, zoning, foundation, equipment-authorization or safe-installation assessment.'});
   if(baseline.samples.length<3)return unavailable('insufficient-profile-samples');
   const meets=analysis=>analysis.samples.slice(1,-1).every(point=>point.fresnelFraction>=targetFresnelFraction);
   const solution=(analysis,left,right,extra,iterations)=>({...metadata,status:'solved',iterations,additionalLeftM:left-antennaLeftM,additionalRightM:right-antennaRightM,requiredLeftM:left,requiredRightM:right,additionalHeightM:extra,
   evaluatedMinimumClearanceM:analysis.minimumClearanceM,clearanceMetTarget:true,
   limitation:'Computed antenna heights above supplied endpoints only. No structural, zoning, foundation, equipment-authorization or safe-installation assessment.'});
   if(antennaLeftM>searchCeilingM||antennaRightM>searchCeilingM)return unavailable('base-height-exceeds-search-ceiling');
   const maximumAddition=mode==='both'?searchCeilingM-Math.max(antennaLeftM,antennaRightM):mode==='left'?searchCeilingM-antennaLeftM:searchCeilingM-antennaRightM;
   if(meets(baseline))return solution(baseline,antennaLeftM,antennaRightM,0,0);
   const at=addition=>{
   const left=antennaLeftM+(mode==='both'||mode==='left'?addition:0),right=antennaRightM+(mode==='both'||mode==='right'?addition:0);
   return {analysis:evaluate(left,right),left,right};
   };
   if(!meets(at(maximumAddition).analysis))return unavailable('unachievable-within-search-bound');
   let low=0,high=maximumAddition,iterations=0;
   while(high-low>toleranceMeters&&iterations<48){
   const middle=(low+high)/2;
   if(meets(at(middle).analysis))high=middle;else low=middle;
   iterations++;
   }
   const result=at(high);
   return solution(result.analysis,result.left,result.right,high,iterations);
   }
