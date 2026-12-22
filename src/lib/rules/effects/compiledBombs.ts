import type {ConditionInstance,ConditionName,DegreeOfSuccess} from '../../../types/pf2e';
import {itemEntries} from '../imports/compiledEntries';

export const STRIKE_BOMB='strike.bomb';
type Until='thrower-turn-start'|'own-turn-end';
interface Afflicts {name:string;value?:number;until?:Until;while?:'Sickened'}
/** What one published bomb or splash vial does when its Strike lands. */
export interface CompiledBomb {
 traits:readonly string[];splash:number;damageType:string;
 /** Missing when the Strike deals only persistent and splash damage. */
 formula?:string;
 attackBonus?:number;rangeFt?:number;material?:'cold-iron'|'silver';
 /** Everyone else takes no damage from it. */
 harmsOnly?:'vitality'|'holy'|'unholy';
 persistent?:{formula:string;type:string;speedPenaltyFt?:number;recoveryInteract?:true};
 rider?:Afflicts&{on:'hit'|'damage';critical?:number};
 save?:{save:'fortitude'|'reflex'|'will';dc:number;radiusFt:number;splashedImprove?:true;outcomes:Partial<Record<DegreeOfSuccess,readonly Afflicts[]>>};
}
// Facts with a live owner. The compiler's grammar can state no others, so one
// that is missing here is a build error, never a silently dropped effect.
const owned=new Set(['traits','splash','damageType','formula','attackBonus','rangeFt','material','harmsOnly','persistent','rider','save']);
const riders=new Set(['Off-Guard','Frightened','Enfeebled','Speed penalty']),afflicts=new Set(['Sickened','Slowed','Blinded','Deafened']);
const bombs=new Map<string,CompiledBomb>(itemEntries.flatMap(entry=>{
 const [action]=entry.actions,[effect]=action?.effects??[];
 if(effect?.type!==STRIKE_BOMB)return [];
 const bomb={...effect.data,traits:(action.traits.action??[]).map(t=>t.id)} as unknown as CompiledBomb;
 if(action.effects.length!==1||Object.keys(bomb).some(k=>!owned.has(k))||!Number.isSafeInteger(bomb.splash)||bomb.splash<1||!bomb.formula&&!bomb.persistent||
  bomb.rider&&!riders.has(bomb.rider.name)||bomb.save&&Object.values(bomb.save.outcomes).flat().some(c=>!afflicts.has(c.name)))throw Error('Unsupported compiled bomb: '+entry.sourceId);
 return [[entry.sourceId,bomb] as const];
}));
export const compiledBomb=(sourceId:string|undefined):CompiledBomb|undefined=>sourceId===undefined?undefined:bombs.get(sourceId);

/** Facts of the whole throw that its damage and its immunities depend on. */
export function bombMechanics(sourceId:string|undefined){
 const bomb=compiledBomb(sourceId);
 if(!bomb)return;
 const {traits,persistent}=bomb,divine=traits.includes('divine');
 return {material:bomb.material,
  // Void damage from any source harms only the living.
  recipient:bomb.harmsOnly??(bomb.damageType==='void'?'void' as const:undefined),
  // An emotion effect does nothing at all to a creature immune to it.
  effectTraits:traits.includes('emotion')?traits:undefined,
  divine,sanctification:!divine?undefined:traits.includes('holy')?'holy' as const:traits.includes('unholy')?'unholy' as const:undefined,
  damageRider:bomb.rider?.on==='damage',persistentOnly:!bomb.formula,
  persistentRecoveryInteract:persistent?.recoveryInteract,persistentSpeedPenaltyFt:persistent?.speedPenaltyFt};
}
/** What a hit leaves on the target, in the form stored on the item itself. */
export function bombRider(sourceId:string){
 const rider=compiledBomb(sourceId)?.rider;
 if(!rider)return {};
 const {name,value,until,critical}=rider;
 return {appliesConditionToTarget:{name:(name==='Speed penalty'?'Frost Vial':name) as ConditionName,...(value?{value}:{}),...(until?{durationRounds:1}:{})},
  ...(critical?{criticalConditionValue:critical}:{}),...(until==='thrower-turn-start'?{riderUntilThrowerTurn:true}:{}),...(rider.on==='damage'?{riderVitalityOnly:true}:{})};
}
/** The save that creatures near the blast attempt, with what each result does.
 * The planned attack owns the check, the conditions and their replay. */
export function bombSave(sourceId:string|undefined){
 const bomb=compiledBomb(sourceId),save=bomb?.save;
 if(!save)return;
 const condition=({name,value,until,while:other}:Afflicts):ConditionInstance=>({name:name as ConditionName,...(value?{value}:{}),
  ...(until?{durationRounds:1,expiresAt:'end' as const}:{}),...(other?{expiresWhileCondition:other,conditionFloor:true as const}:{}),...(name==='Sickened'?{spellDC:save.dc}:{})});
 return {save:save.save,dc:save.dc,radiusFt:save.radiusFt,splashedImprove:save.splashedImprove===true,traits:bomb.traits,
  outcomes:Object.fromEntries(Object.entries(save.outcomes).filter(([,list])=>list.length).map(([degree,list])=>[degree,list.map(condition)])) as Partial<Record<DegreeOfSuccess,readonly ConditionInstance[]>>};
}
