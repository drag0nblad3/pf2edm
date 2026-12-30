import type {Combatant,DegreeOfSuccess,EnemyAbility,SaveKey,WeaponAttack,GridTile} from '../../../types/pf2e';
import creatures from '../../../data/compendium/creatures.json';
import saveCatalog from '../../../data/compendium/runtime-monster-save-rules.json';
import {isLiving,receivesVoidHealing} from '../../spellEffects';
import {matchesPredicate} from '../core/predicates';
import type {RuleContext,RuleDamageDice,RuleElement} from '../core/contracts';
import {RuleRegistry} from '../core/ruleRegistry';
import {applyDegreeAdjustments} from '../resolution/checks';
import {embeddedEntries} from './compiledEntries';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {lensDistanceFt} from '../combat/distortionLens';
import {aquaticRangeIncrement} from '../combat/waterMovement';
import {fixedStrikeRange} from '../combat/weaponRange';
import {strikeRangeIncrement} from '../../playerRules';
import {roundUseIssue,spendRoundUse,type AbilityClock} from '../integration/abilityResources';

/** What a stat block's passive abilities always do to its own Strikes and
 * saves, as their compiled entries state it. */
type Published={readonly name:string;readonly action:string;readonly actions:number|null;readonly traits:readonly string[];readonly text:string;readonly slug?:string};
interface Constant{readonly ability:Published;readonly rules:readonly RuleElement[]}
type Owner=Partial<Pick<Combatant,'id'|'side'|'sourceEnemyId'|'monsterSaveRoot'|'abilities'>>;

const registry=new RuleRegistry(),PREFIX='Published rule (manual unless separately automated): ';
const rows=new Map((creatures as unknown as readonly {id:string;abilities:readonly Published[]}[]).map(c=>[c.id,c.abilities]));
const constants=new Map<string,readonly Constant[]>();
for(const [root,entries] of embeddedEntries){
 const own=entries.filter(e=>e.rules.some(r=>r.id.startsWith(e.sourceId+'/constant:'))).map(e=>{
  const found=rows.get(root)?.filter(a=>a.name===e.rules[0].source.name&&a.action==='passive')??[];
  if(found.length!==1)throw Error('Constant ability without its creature: '+e.sourceId);
  return {ability:found[0],rules:e.rules};
 });
 if(own.length)constants.set(root,own);
}
const slugOf=(name:string)=>name.toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
export const isConstantAbilityRoot=(id:string)=>constants.has(id);
function owned(actor:Owner):readonly Constant[]{
 const root=actor.monsterSaveRoot;
 if(actor.side!=='enemy'||!root||root.revision!==saveCatalog.revision||root.actorId!==actor.id||!root.placementId||root.placementId!==actor.sourceEnemyId)return [];
 return (constants.get(root.parentId)??[]).filter(({ability:p})=>{
  const slugs=[p.slug??slugOf(p.name),p.slug??p.name.trim().toLowerCase().replace(/[\s_]+/g,'-')];
  const found=(actor.abilities??[]).filter(a=>a.name===p.name||slugs.includes(a.ruleSlug??''));
  return found.length===1&&found[0].name===p.name&&found[0].type==='passive'&&found[0].actions==='free'&&found[0].description===PREFIX+p.text&&
   (found[0].ruleSlug===undefined||slugs.includes(found[0].ruleSlug))&&JSON.stringify(found[0].traits??[])===JSON.stringify(p.traits);
 });
}
/** The published creature has it as a compiled entry, so a formula saved
 * before that no longer stands in for a missing ability. */
export const publishesConstantAbility=(actor:Owner,slug:string)=>!!constants.get(actor.monsterSaveRoot?.parentId??'')?.some(c=>slugOf(c.ability.name)===slug);
/** Its own entry plays the ability, so no reader of ability text may add it again. */
export const playsConstantAbility=(actor:Owner,slug:string)=>owned(actor).some(c=>slugOf(c.ability.name)===slug);
/** The rules of one ability the actor really owns. */
export const constantAbilityRules=(actor:Owner,ability:Pick<EnemyAbility,'name'>):readonly RuleElement[]=>owned(actor).find(c=>c.ability.name===ability.name)?.rules??[];

type StrikeView=Pick<WeaponAttack,'name'|'isRanged'>;
const weaponOptions=(w:StrikeView)=>['item:'+(w.isRanged?'ranged':'melee'),'item:slug:'+slugOf(w.name)];
function targetOptions(t:Combatant,offGuard:boolean):string[]{
 const held=t.conditions.filter(c=>(c.value??1)>0).map(c=>slugOf(c.name)).filter(c=>c!=='off-guard');
 // Grabbed includes Immobilized; Restrained includes both.
 const all=new Set([...held,...(held.includes('grabbed')||held.includes('restrained')?['immobilized']:[]),...(offGuard?['off-guard']:[])]);
 // Living takes what is printed for the living, and undead theirs; a construct is neither.
 const mode=receivesVoidHealing(t)?['target:mode:undead']:isLiving(t)?['target:mode:living']:[];
 return [...[...all].map(c=>'target:condition:'+c),...(t.traits??[]).map(x=>'target:trait:'+x.trim().toLowerCase()),...mode];
}
const context=(actor:Owner,options:readonly string[],kind:'damage'|'save',selector:string):RuleContext=>({actorId:actor.id!,targetIds:[],actionId:'constant:'+kind,source:{id:'constant:'+kind,kind:'basic',name:'Creature passive'},
 traits:{},facts:{},options:[...options],roll:{id:'constant:'+kind,kind,selector,subjectId:actor.id!}});
/** Extra dice on this Strike. `weapon`: more of the Strike's own damage. */
export function constantStrikeDice(actor:Combatant,w:WeaponAttack,t:Combatant,offGuard:boolean,clock?:AbilityClock,geometry?:{state:readonly Combatant[];tiles?:Map<string,GridTile>}):(RuleDamageDice&{readonly weapon:boolean})[]{
 const rules=owned(actor).flatMap(c=>c.rules).filter(r=>r.type==='DamageDice'&&(!roundLimited(r)||clock&&!roundUseIssue(actor,r.id,clock)));
 if(!rules.length)return [];
 const own=new Set(rules.filter(r=>r.data.type==='weapon').map(r=>r.id));
 // The registry reads real damage types only; the caller adds these dice to the Strike's own.
 const increment=w.isRanged&&!fixedStrikeRange(w)?strikeRangeIncrement(actor,w):undefined;
 const range=geometry?.tiles?aquaticRangeIncrement(actor,t,increment,geometry.tiles,w):increment;
 const shot=Math.max(0,creatureDistanceFt(actor,t)+lensDistanceFt(geometry?.state,actor,t));
 const rangeOptions=range&&shot<=range?['target:range-increment:1']:[];
 const out=registry.collect(rules.map(r=>own.has(r.id)?{...r,data:{...r.data,type:'bludgeoning'}}:r),context(actor,[...weaponOptions(w),...targetOptions(t,offGuard),...rangeOptions,ROUND_FIRST_HIT],'damage','strike-damage'));
 if(out.issues.length)throw Error('Constant ability does not resolve: '+out.issues[0].message);
 return out.damageDice.map(d=>({...d,weapon:own.has(d.id)}));
}
export const ROUND_FIRST_HIT='self:round-first-hit';
const roundLimited=(r:RuleElement)=>r.predicate&&'all' in r.predicate&&r.predicate.all.some(p=>'option' in p&&p.option===ROUND_FIRST_HIT);
/** Debit a printed first-hit passive at the settled Strike check, not the attack
 * attempt or damage dealt. The same ledger works for reactions and replay. */
export function spendConstantStrikeHit(actor:Combatant,w:WeaponAttack,clock:AbilityClock):Combatant{
 const eligible=owned(actor).flatMap(c=>c.rules).filter(r=>r.type==='DamageDice'&&roundLimited(r)&&strikeParts(r).every(p=>matchesPredicate(p,context(actor,weaponOptions(w),'damage','strike-damage'))));
 return eligible.reduce((a,r)=>roundUseIssue(a,r.id,clock)?a:spendRoundUse(a,r.id,clock),actor);
}
/** Could this Strike ever carry the ability, whatever its target? */
const carries=(c:Constant,w:StrikeView)=>c.rules.some(r=>r.type==='DamageDice'&&strikeParts(r).every(p=>matchesPredicate(p,context({id:'owner'},weaponOptions(w),'damage','strike-damage'))));
const strikeParts=(r:RuleElement)=>r.predicate&&'all' in r.predicate?r.predicate.all.filter(p=>JSON.stringify(p).includes('"item:')):[];
const constantEffect=(c:Constant,w:StrikeView,effect:string)=>effect===(c.ability.slug??slugOf(c.ability.name))&&carries(c,w);
/** Source-level discovery is not acquisition: runtime must prove the actor
 * still owns the corresponding passive before admitting its rider. */
export const publishedConstantStrikeEffect=(root:string,w:StrikeView,effect:string):boolean=>(constants.get(root)??[]).some(c=>constantEffect(c,w,effect));
export const ownedConstantStrikeEffect=(actor:Combatant,w:StrikeView,effect:string):boolean=>owned(actor).some(c=>constantEffect(c,w,effect));
/** Every listed effect must be independently covered, even if one is conditional. */
export const constantStrikeAttachment=(actor:Combatant,w:WeaponAttack):boolean=>!!w.attackEffects?.length&&w.attackEffects.every(e=>ownedConstantStrikeEffect(actor,w,e));
export const constantGhostTouch=(actor:Combatant):boolean=>owned(actor).some(c=>c.rules.some(r=>r.type==='AdjustStrike'&&r.data.property==='property-runes'&&r.data.value==='ghost-touch'));
export function constantSaveDegree(actor:Combatant,save:SaveKey,degree:DegreeOfSuccess,traits:readonly string[]=[]):DegreeOfSuccess{
 const rules=owned(actor).flatMap(c=>c.rules).filter(r=>r.type==='AdjustDegreeOfSuccess'&&r.data.selector===save);
 if(!rules.length)return degree;
 const out=registry.collect(rules,context(actor,traits.map(t=>'item:trait:'+t.trim().toLowerCase()),'save',save));
 if(out.issues.length)throw Error('Constant ability does not resolve: '+out.issues[0].message);
 // Upgrades never add up, so one match settles it.
 const match=out.degreeAdjustments.filter(a=>a.from.includes(degree)).slice(0,1).map(a=>a.to!==undefined?{source:a.id,from:degree,to:a.to}:{source:a.id,from:degree,shift:a.shift!});
 return applyDegreeAdjustments(degree,match).degree;
}
