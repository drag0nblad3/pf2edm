import type {Combatant,ConditionInstance,WeaponAttack} from '../../../types/pf2e';
import type {CompiledEntry} from '../core/contracts';
import type {StrikeVariant} from '../integration/strikeVariants';
import {availableHands} from '../../playerEquipmentRules';
import {withinCreatureReach} from '../combat/gridGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {strikeProgramEntries} from './compiledEntries';
import {ownsPublishedFeat} from './ownedRuleAdmission';

/** Plays an authored Strike program (authored-programs.json) on the ordinary
 * native Strike. A program is made of these steps and nothing else:
 *  strike.resolve    the Strike, with the weapon and state it requires
 *  condition.apply   a condition on the target, on the named degrees
 *  knowledge.recall  a free Recall Knowledge about the target
 * Cost, traits, press and flourish come from the published record. */
type Degree='success'|'criticalSuccess';
interface ConditionStep {name:ConditionInstance['name'];value?:number;ifDamaged?:true;heldBy?:'free-hand';within?:'hand-reach';until?:'start-of-next-turn'|'end-of-next-turn'}

const requirements:Record<string,(a:Combatant,t:Combatant)=>string|undefined>={
 'free-hand':a=>(a.heldWeaponHands!==undefined||a.freeHands!==undefined)&&availableHands(a)>=1?undefined:'needs a free hand',
 'target-in-hand-reach':(a,t)=>withinCreatureReach(a,t,meleeReachFt(a))?undefined:'needs a target within reach of your free hand',
};
const weapons:Record<string,(w:WeaponAttack)=>string|undefined>={melee:w=>w.isRanged?'is a melee Strike':undefined};
/** Saved sheets from before feats carried a published ID are known by name. */
const owns=(a:Combatant,id:string,name:string)=>ownsPublishedFeat(a,id)||a.side==='pc'&&!a.masterCombatantId&&
 !!a.feats?.some(f=>!f.publishedFeatSourceId&&f.name.trim().toLowerCase()===name.toLowerCase()&&f.level<=a.level);

function condition(c:ConditionStep,a:Combatant,turnOwnerId:string):ConditionInstance{
 return {name:c.name,...(c.value?{value:c.value}:{}),
  ...(c.heldBy?{combatGrabHold:true}:{}),...(c.heldBy||c.within?{endsOutsideSourceHandReach:true as const}:{}),
  ...(c.until?{sourceId:a.id,expiresOnId:a.id,...(c.until==='start-of-next-turn'?{durationRounds:1,expiresAt:'start' as const}:{durationRounds:turnOwnerId===a.id?2:1,expiresAt:'end' as const})}:{})};
}
export function strikeProgram(entry:CompiledEntry):StrikeVariant{
 const [action]=entry.actions,[strike,...steps]=action.effects,name=action.source.name,traits=(action.traits.action??[]).map(t=>t.id);
 const on=(type:string,degree:Degree)=>steps.filter(s=>s.type===type&&s.when?.outcomes.includes(degree)).map(s=>s.data);
 const conditions=(critical:boolean)=>on('condition.apply',critical?'criticalSuccess':'success') as unknown as ConditionStep[];
 const recalls=on('knowledge.recall','success').length>0,holds=conditions(false).some(c=>c.heldBy);
 return {id:entry.sourceId,source:action.source,cost:Number(action.costs[0].amount) as 1|2,traits:['attack',...traits],flourish:traits.includes('flourish'),
  boardKey:name.toLowerCase().replace(/[^a-z]+/g,'_'),
  issue:(a,t,w)=>{
   const why=(strike.data.weapon===undefined?undefined:weapons[String(strike.data.weapon)](w))??
    ((strike.data.requires??[]) as string[]).map(r=>requirements[r](a,t)).find(Boolean)??
    (holds&&t.conditions.some(c=>c.name==='Grabbed'||c.name==='Restrained')?'needs a target that nothing holds yet':undefined);
   return !owns(a,entry.sourceId,name)?'Acquired '+name+' required':why&&name+' '+why;
  },
  onHit:(a,critical,turn)=>conditions(critical).filter(c=>!c.ifDamaged).map(c=>condition(c,a,turn)),
  onDamage:(a,critical,turn)=>conditions(critical).filter(c=>c.ifDamaged).map(c=>condition(c,a,turn)),
  ...(recalls?{recalls:{criticalBonus:Number(on('knowledge.recall','criticalSuccess')[0]?.bonus??0)}}:{})};
}
export const STRIKE_PROGRAMS:readonly StrikeVariant[]=strikeProgramEntries.map(strikeProgram);
