import {mkdir,writeFile} from 'node:fs/promises';
import {analyseProfile,fresnelRadiusM,parseProfileCsv} from './path.mjs';
const csv='distance_m,elevation_m,label\n0,0,A ridge\n2500,52,hill\n5000,0,B endpoint\n';
const points=parseProfileCsv(csv);
const result=analyseProfile(points,{frequencyHz:145_500_000,antennaLeftM:20,antennaRightM:20,samplingStepM:250});
console.log(JSON.stringify({source:'synthetic software-test profile, not surveyed terrain',criticalPoint:result.criticalPoint.label,minimumClearanceM:result.minimumClearanceM,referenceFreeSpaceLossDb:result.referenceFreeSpaceLossDb,midpointRadiusM:fresnelRadiusM(2500,2500,145_500_000),sixtyPercentCriterion:result.clearanceMet60Percent,suppliedPoints:result.suppliedPointCount,analysedSamples:result.analysedSampleCount,interpolatedSamples:result.interpolatedSampleCount,sampling:result.profileSampling},null,2));
const url=new URL('../../samples/synthetic-profile.csv',import.meta.url);await mkdir(new URL('./',url),{recursive:true});await writeFile(url,csv,'utf8');
