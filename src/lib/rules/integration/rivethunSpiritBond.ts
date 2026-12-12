import type {DailyResources,ImportedFeat,SkillKey} from '../../../types/pf2e';
import {ownedArchetypeGrant} from '../imports/archetypeGrants';
import {isDniSpell} from '../../compendium/contentDni';
import {ALL_SKILLS} from '../../pf2eRules';

export const BOND_WITH_SPIRIT='actions:4d6QSFBP4lMUYrVK';
export const ENTREAT_SPIRIT='spells:Yph1UqZU8vMc9bJG';
type Owner={id:string;level:number;feats?:readonly ImportedFeat[];daily?:DailyResources};
type Bond=NonNullable<DailyResources['rivethunSpiritBond']>;
/** Facts supplied by the exploration activity owner after resolving ten
 * minutes of uninterrupted activity; never infer consent or distance. */
export type SpiritBondObservation={kind:'creature'|'terrain';targetId:string;distanceFt:number;willing?:boolean;currentTerrain?:boolean};
type Clock={day:number;nowSeconds:number};
const nonempty=(x:unknown):x is string=>typeof x==='string'&&x.trim().length>0;
const clockValid=(clock:Clock)=>Number.isSafeInteger(clock.day)&&clock.day>=0&&Number.isSafeInteger(clock.nowSeconds)&&clock.nowSeconds>=0;
const owns=(owner:Owner)=>!!ownedArchetypeGrant({...owner,side:'pc'},'emissary')&&!isDniSpell('Entreat Spirit',ENTREAT_SPIRIT);
function validBond(owner:Owner,clock:Clock):Bond|undefined{
 const b=owner.daily?.rivethunSpiritBond;
 if(!owns(owner)||!clockValid(clock)||!b||b.ownerId!==owner.id||!nonempty(b.targetId)||!['creature','terrain'].includes(b.kind)||b.day!==clock.day||
    !Number.isSafeInteger(b.boundAtSeconds)||b.boundAtSeconds<0||b.boundAtSeconds>clock.nowSeconds)return;
 return b;
}
/** Atomic daily record settlement. The caller owns time and world geometry;
 * both the starting and ending facts must refer to the same target. */
export function settleSpiritBond(owner:Owner,start:Clock,end:Clock,before:SpiritBondObservation,after:SpiritBondObservation):DailyResources|undefined{
 if(!owns(owner)||!nonempty(owner.id)||!clockValid(start)||!clockValid(end)||end.nowSeconds-start.nowSeconds!==600||end.day<start.day||
    before.kind!==after.kind||before.targetId!==after.targetId||!nonempty(before.targetId))return;
 const legal=(o:SpiritBondObservation)=>Number.isFinite(o.distanceFt)&&o.distanceFt>=0&&
  (o.kind==='creature'?o.willing===true&&o.targetId!==owner.id&&o.distanceFt<=5:o.kind==='terrain'&&o.currentTerrain===true&&o.distanceFt===0);
 if(!legal(before)||!legal(after))return;
 return {...owner.daily,rivethunSpiritBond:{ownerId:owner.id,kind:after.kind,targetId:after.targetId,day:end.day,boundAtSeconds:end.nowSeconds}};
}
/** Positive observed separation severs the bond permanently. An unknown
 * observation is not evidence for either successful casting or severance. */
export function severSpiritBond(owner:Owner):DailyResources{
 const daily={...owner.daily};delete daily.rivethunSpiritBond;return daily;
}
export function reconcileSpiritBond(owner:Owner,clock:Clock,observation?:Pick<SpiritBondObservation,'kind'|'targetId'|'distanceFt'>):DailyResources|undefined{
 const bond=validBond(owner,clock);
 if(!bond)return owner.daily?.rivethunSpiritBond?severSpiritBond(owner):owner.daily;
 if(observation&&observation.kind===bond.kind&&observation.targetId===bond.targetId&&Number.isFinite(observation.distanceFt)&&observation.distanceFt>5280)return severSpiritBond(owner);
 return owner.daily;
}
export function spiritBondInRange(owner:Owner,clock:Clock,observation?:Pick<SpiritBondObservation,'kind'|'targetId'|'distanceFt'>):boolean{
 const bond=validBond(owner,clock);
 return !!bond&&!!observation&&observation.kind===bond.kind&&observation.targetId===bond.targetId&&Number.isFinite(observation.distanceFt)&&observation.distanceFt>=0&&observation.distanceFt<=5280;
}
export function entreatSpiritSkills():SkillKey[]{return ALL_SKILLS.filter(s=>['int','wis','cha'].includes(s.ability)).map(s=>s.key);}
export function entreatSpiritBonus(rank:number):number{
 return Number.isSafeInteger(rank)&&rank>=1&&rank<=10?rank>=8?3:rank>=4?2:1:0;
}
