import {compiledDoses,type CompiledDose} from '../effects/compiledDoses';
import {compiledWornGrants} from '../effects/compiledUses';
import {compiledMutagens} from '../effects/compiledMutagens';

/** A compiled drink or food, what a worn item grants, or a mutagen by its family. */
type DoseDefinition=Omit<CompiledDose,'category'>&{category?:CompiledDose['category'];stoneBody?:true;juggernautHp?:number;fortitudeUpgrade?:'success'|'both';quicksilverSpeed?:number;ommatophoric?:true;cognitive?:true;bestial?:true;bendyArm?:true;reachBonus?:number;serene?:true;drakeheart?:true;deadweight?:true;energy?:true;choice?:true};
export const definitions:Readonly<Record<string,DoseDefinition>>={
 ...compiledDoses,
 ...compiledWornGrants,
 ...Object.fromEntries(Object.entries(compiledMutagens).map(([id,d])=>[id,{bonus:d.value,seconds:d.seconds,traits:[],...(d.skillRank?{choice:true as const}:d.family==='stone-body'?{stoneBody:true as const}:d.family==='quicksilver'?{quicksilverSpeed:d.speedBonus}:d.family==='ommatophoric'?{ommatophoric:true as const}:d.family==='cognitive'?{cognitive:true as const}:d.family==='bestial'?{bestial:true as const}:d.family==='bendy-arm'?{bendyArm:true as const,reachBonus:d.reachFt}:d.family==='serene'?{serene:true as const}:d.family==='drakeheart'?{drakeheart:true as const}:d.family==='deadweight'?{deadweight:true as const}:d.family==='energy'?{energy:true as const}:{juggernautHp:d.temporaryHp,fortitudeUpgrade:d.fortitudeUpgrade})}])),
};
