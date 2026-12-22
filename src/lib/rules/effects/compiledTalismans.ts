import type {EffectDefinition,Predicate,RuleSource} from '../core/contracts';
import {matchesPredicate} from '../core/predicates';
import {triggerOptions as o} from '../core/triggerOptions.mjs';
import {itemEntries} from '../imports/compiledEntries';

/** Extra damage one accepted activation adds to its own hit. */
export interface ActivatedStrikeDamage {category:'precision'|'persistent';damageType?:string;formula?:string;perWeaponDie?:number;perWeaponDieOnCritical?:number;requires?:'sneak-attack'}
/** A talisman affixed to a weapon and activated for free during a Strike. */
export interface AffixedActivation {source:RuleSource;event:'check.before'|'check.degree';predicate:Predicate|undefined;
 /** Runic Weapon rank that grants the published fundamental runes. */
 runeRank?:number;damage?:readonly ActivatedStrikeDamage[]}
const runeRanks:Readonly<Record<number,number>>={1:1,2:6,3:9};
const RUNES='weapon.fundamental-runes',DAMAGE='strike.extra-damage';
function read(effects:readonly EffectDefinition[]):Pick<AffixedActivation,'runeRank'|'damage'>|undefined{
 const [first]=effects;
 if(first?.type===RUNES){
  const {potency,striking,until}=first.data,rank=runeRanks[Number(potency)];
  return effects.length===1&&rank&&potency===striking&&until==='end-of-turn'?{runeRank:rank}:undefined;
 }
 const damage=effects.map(e=>e.data as unknown as ActivatedStrikeDamage);
 const readable=(d:ActivatedStrikeDamage)=>(d.requires===undefined||d.requires==='sneak-attack')&&
  (d.category==='precision'?!!d.formula&&d.perWeaponDie===undefined:d.category==='persistent'&&!!d.damageType&&(d.formula===undefined)!==(d.perWeaponDie===undefined));
 return effects.length&&effects.every(e=>e.type===DAMAGE)&&damage.every(readable)?{damage}:undefined;
}
const activations=new Map<string,AffixedActivation>(itemEntries.flatMap(entry=>{
 const [action]=entry.actions,[trigger]=entry.triggers;
 if(!action?.effects.some(e=>e.type===RUNES||e.type===DAMAGE))return [];
 const effect=read(action.effects),event=trigger?.event;
 if(!effect||entry.triggers.length!==1||trigger.activation!=='free-action'||(effect.runeRank?event!=='check.before':event!=='check.degree'))throw Error('Unsupported weapon talisman: '+entry.sourceId);
 return [[entry.sourceId,{source:action.source,event:event as AffixedActivation['event'],predicate:trigger.predicate,...effect}] as const];
}));
export const affixedActivation=(sourceId:string|undefined):AffixedActivation|undefined=>sourceId===undefined?undefined:activations.get(sourceId);
/** Whether the published trigger holds for this owner's own Strike. */
export function affixedActivationTriggered(a:AffixedActivation,strike:{actorId:string;targetId:string;event:string;degree?:string;offGuard?:boolean}):boolean{
 const hit=strike.degree==='success'||strike.degree==='criticalSuccess';
 const options=[o.self,o.attack,o.affixedWeapon,...(hit?[o.hit]:[]),...(strike.degree==='criticalSuccess'?[o.criticalHit]:[]),...(strike.offGuard?[o.offGuard]:[])];
 return a.event===strike.event&&matchesPredicate(a.predicate,{source:a.source,actionId:a.source.id,actorId:strike.actorId,targetIds:[strike.targetId],traits:{},options,facts:{}});
}
