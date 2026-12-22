import {compiledDoses,type CompiledDose} from '../effects/compiledDoses';
import {reviewedMutagens} from './reviewedMutagenProfiles';
import {temporaryMutagenSkillRules} from './temporaryMutagenSkillRules';

/** A compiled drink or food, or a mutagen family from its reviewed profile. */
type DoseDefinition=Omit<CompiledDose,'category'>&{category?:CompiledDose['category'];stoneBody?:true;juggernautHp?:number;fortitudeUpgrade?:'success'|'both';quicksilverSpeed?:number;ommatophoric?:true;cognitive?:true;bestial?:true;bendyArm?:true;serene?:true;drakeheart?:true;deadweight?:true;energy?:true;choice?:true};
export const definitions:Readonly<Record<string,DoseDefinition>>={
 ...compiledDoses,
 ...Object.fromEntries(Object.entries(reviewedMutagens).map(([id,d])=>[id,{bonus:d.value,seconds:d.seconds,traits:[],...(Object.hasOwn(temporaryMutagenSkillRules,id)?{choice:true as const}:d.family==='stone-body'?{stoneBody:true as const}:d.family==='quicksilver'?{quicksilverSpeed:d.speedBonus}:d.family==='ommatophoric'?{ommatophoric:true as const}:d.family==='cognitive'?{cognitive:true as const}:d.family==='bestial'?{bestial:true as const}:d.family==='bendy-arm'?{bendyArm:true as const}:d.family==='serene'?{serene:true as const}:d.family==='drakeheart'?{drakeheart:true as const}:d.family==='deadweight'?{deadweight:true as const}:d.family==='energy'?{energy:true as const}:{juggernautHp:d.temporaryHp,fortitudeUpgrade:d.fortitudeUpgrade})}])),
};
