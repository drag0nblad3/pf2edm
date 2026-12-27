import {standsBetween} from '../combat/defensiveGeometry';
import {meleeReachFt} from '../combat/sizeEffects';
import {creatureDistanceFt} from '../combat/gridGeometry';
import type {Combatant} from '../../../types/pf2e';
import type {ActionRequest} from '../core/contracts';
import {FOCUSED_STRIKE,HELD_STRIKE,LONG_STRIKE,heldStrikeRule,longStrikeRule} from './strikeVariants';
import {compiledAfterCast,compiledFocusedStrikes,compiledLandings,type Landing,compiledStrideStrikes,compiledStrikeSeries,type StrikeSeries} from '../imports/compiledCreatureStrikes';
import {lookupCreature} from '../../bestiary';
import {projectEnemyTemplate} from '../../pf2eRules';
import {templateStrike} from '../core/creatureTemplate';
import {samePublishedRangedWeapon} from './strikeTraitAdmission';
import {STRIKE,strikePilotIssues,type StrikeGeometry} from './atomicStrike';
import {unseenStateFor} from '../combat/conditionState';

/** Extra damage on a Strike made right after casting a spell, once per turn. */
export function afterCastStrike(actor:Combatant,g:StrikeGeometry){
 const cast=actor.castBeforeThisAction,placed=actor.side==='enemy'&&cast?.kind==='spell-cast'?g.encounter.enemies?.filter(e=>e.id===actor.sourceEnemyId)??[]:[];
 const rule=placed.length===1&&placed[0].compendiumId?compiledAfterCast.get(placed[0].compendiumId):undefined;
 return rule&&!actor.turnSourceUses?.includes(rule.sourceId)?{source:{id:rule.sourceId,kind:'creature' as const,name:rule.name},damage:{category:'ordinary' as const,damageType:rule.type,formula:rule.formula}}:undefined;
}
/** Two activities say more than a compiled series can: one shot at two creatures,
 * and a Disarm after both hits. Their text must match exactly. */
interface Profile {root:string;item:string;name:string;text:string;weapons:readonly string[];min:number;penalty:number;count:'each'|'one';timing:'sequential'|'deferred';followup?:'disarm';sharedShot?:true}
const profiles:readonly Profile[]=[
 {root:'pathfinder-npc-core:liMzj39g48s8ZtIf',item:'FyFIRoWjKDG22nQw',name:'Full Bore',text:"The sniper makes an arquebus Strike against two creatures that are adjacent to each other. The attack ignores any lesser cover one target provides the other. Roll damage once, and apply it to each creature the sniper hits. This counts as two attacks when determining the sniper's multiple attack penalty.",weapons:['Arquebus','Arquebus'],min:2,penalty:0,count:'each',timing:'deferred',sharedShot:true},
 {root:'pathfinder-npc-core:bMKM6SKTBN8M4I8K',item:'5iTqDt4fDSnYuJIg',name:'Dual Disarm',text:'The captain makes two Strikes, one with their rapier and one with their main-gauche (in either order). If both Strikes hit, the ship captain can attempt to [[/act disarm]] the target. Their multiple attack penalty increases only after all the attacks are made.',weapons:['Rapier','Main-Gauche'],min:2,penalty:0,count:'each',timing:'deferred',followup:'disarm'},
];
export type StrikeSeriesSelection={targetIds:string[];weaponIds:string[];stepTargetIds?:string[];/** The one-action activity, once per turn. */quick?:true};
const prefix='Published rule (manual unless separately automated): ';
const normalize=(s:string)=>s.trim().replace(/\s+/g,' ');
/** Activities made of a creature's own Strikes; the last hit can carry a free maneuver. */
const creatureStrikeActivities=new Set(['activity:published-strike-series','activity:published-flurry','activity:authored-stride-strike','activity:authored-scurry']);
export const isCreatureStrikeActivity=(actionId:string)=>creatureStrikeActivities.has(actionId)||actionId===FOCUSED_STRIKE;
type OwnStrikes={name:string;weapons:readonly string[];sharedShot?:true;cost?:1|3;/** Its action traits, when it has any. */traits?:readonly string[]};
/** The placed creature's published activity and the Strikes it names, while
 * both are exactly as printed. */
function bindOwnStrikes<T extends OwnStrikes>(actor:Combatant,g:StrikeGeometry,pick:(root:string)=>T|undefined,printed?:(p:T)=>string|undefined){
 const placements=g.encounter.enemies?.filter(e=>e.id===actor.sourceEnemyId)??[],placed=placements[0];
 if(actor.side!=='enemy'||placements.length!==1||!placed.compendiumId||actor.id!=='comb-en-'+placed.id+'-'+g.encounter.enemies.indexOf(placed))return;
 const source=lookupCreature(placed.compendiumId),p=source&&pick(source.id);
 const text=p&&(printed?.(p)??normalize(source?.abilities.find(a=>a.name===p.name)?.text??''));
 if(!source||!p||!text)return;
 const cost=p.cost??2,projection=projectEnemyTemplate(actor,g.encounter,source.level);
 if(!projection)return;
 const rows=source.abilities.filter(a=>a.name===p.name&&a.action==='action'&&a.actions===cost&&sameTraits(a.traits,p.traits)&&normalize(a.text)===text);
 if(rows.length!==1)return;
 const slug=rows[0].slug??p.name.toLowerCase().replace(/\s+/g,'-');
 const owned=(a:typeof actor.abilities)=>a?.filter(v=>v.ruleSlug===slug&&v.name===p.name&&v.actions===cost&&v.type==='manual'&&sameTraits(v.traits,p.traits)&&normalize(v.description)===prefix+text)??[];
 if(owned(actor.abilities).length!==1||owned(projection.effective.abilities).length!==1)return;
 const weaponIds:string[]=[];
 for(const name of p.weapons){
  const matches=source.strikes.filter(w=>w.name===name&&(p.sharedShot?w.isRanged:true)),w=matches[0];
  if(matches.length!==1)return;
  const live=actor.weapons.filter(v=>v.id===w.id),authored=placed.weapons.filter(v=>v.id===w.id);
  if(live.length!==1||authored.length!==1||!samePublishedRangedWeapon(templateStrike(w,projection.template),live[0])||!samePublishedRangedWeapon(templateStrike(w,placed.appliedTemplate??'none'),authored[0]))return;
  weaponIds.push(w.id);
 }
 return {p,cost,weaponIds};
}
export function bindPublishedStrikeSeries(actor:Combatant,g:StrikeGeometry){
 const bound=bindOwnStrikes<Profile|StrikeSeries>(actor,g,root=>profiles.find(p=>p.root===root)??compiledStrikeSeries.get(root),p=>'text' in p?p.text:undefined);
 if(!bound)return;
 const {p,cost,weaponIds}=bound,special='text' in p?p:undefined;
 return {sourceId:'sourceId' in p?p.sourceId:p.root+'/item:'+p.item,name:p.name,weaponIds,min:p.min,penalty:p.penalty,mapCount:p.count,mapTiming:p.timing,cost,...('oncePerTurn' in p&&p.oncePerTurn?{oncePerTurn:true as const}:{}),...('grounded' in p&&p.grounded?{grounded:true as const}:{}),...(special?.sharedShot?{sharedShot:true as const}:{}),...(special?.followup?{followup:special.followup}:{})};
}
const sameTraits=(a:readonly string[]|undefined,b:readonly string[]|undefined)=>[...a??[]].sort().join()===[...b??[]].sort().join();
/** "Strides and then makes a … Strike", with the Strike's weapon. */
export function bindPublishedStrideStrike(actor:Combatant,g:StrikeGeometry){
 const bound=bindOwnStrikes(actor,g,root=>{const c=compiledStrideStrikes.get(root);return c&&{...c,weapons:[c.weapon]};});
 return bound&&{name:bound.p.name,cost:bound.cost,...(bound.p.oncePerTurn?{sourceId:bound.p.sourceId}:{}),weaponId:bound.weaponIds[0],damageAdjustment:bound.p.damageBonus??0,...(bound.p.pushFt?{pushFt:bound.p.pushFt}:{})};
}
/** Arrives by its own spell or out of the ground, then one melee Strike (landingStrike.ts). */
export function bindPublishedLanding(actor:Combatant,g:StrikeGeometry){
 const bound=bindOwnStrikes<Landing&{weapons:string[]}>(actor,g,root=>{const c=compiledLandings.get(root);return c&&{...c,weapons:[c.weapon]};});
 return bound&&{name:bound.p.name,sourceId:bound.p.sourceId,mode:bound.p.mode,weaponId:bound.weaponIds[0],...(bound.p.leapFt?{leapFt:bound.p.leapFt}:{}),...(bound.p.critical?{critical:bound.p.critical}:{})};
}
/** The weapon of "attacks a single target with both its two leaves". */
export function focusedStrikeOf(a:Combatant){
 const rule=a.side==='enemy'?compiledFocusedStrikes.get(a.monsterSaveRoot?.parentId??''):undefined;
 const weapons=rule?a.weapons.filter(w=>w.name===rule.weapon&&!w.isRanged):[];
 return rule&&weapons.length===1&&a.abilities?.filter(x=>x.name===rule.name&&x.type==='manual'&&x.actions===2).length===1?{rule,weapon:weapons[0]}:undefined;
}
/** Worth it only with nobody else in reach; Hungry Flurry covers the rest. */
export function chooseFocusedStrike(actor:Combatant,state:readonly Combatant[],g:StrikeGeometry):{targetId:string;weaponId:string}|undefined{
 const own=focusedStrikeOf(actor);
 if(!own||actor.actionsRemaining<2||actor.attacksThisTurn!==0)return;
 const target=state.find(t=>t.side==='pc'&&!t.defeated&&unseenStateFor(t,actor)!=='undetected'&&!strikePilotIssues(state,actor.id,t.id,own.weapon.id,g,'ordinary',2,false,FOCUSED_STRIKE).length);
 return target&&{targetId:target.id,weaponId:own.weapon.id};
}
/** Worth it while the creature it holds still stands, before a second attack makes letting go likely. A last action renews a lapsing grip instead. */
export function chooseHeldStrike(actor:Combatant,state:readonly Combatant[],g:StrikeGeometry):{targetId:string;weaponId:string}|undefined{
 const rule=heldStrikeRule(actor),weapon=rule&&actor.weapons.find(w=>w.name===rule.weapon&&!w.isRanged);
 if(!rule||!weapon||actor.actionsRemaining<1||actor.attacksThisTurn>=2)return;
 const target=state.find(t=>t.side==='pc'&&!t.defeated&&!t.conditions.some(c=>c.name==='Prone'||actor.actionsRemaining<2&&c.sourceId===actor.id&&rule.holds.includes(c.name)&&c.durationRounds===1)&&!strikePilotIssues(state,actor.id,t.id,weapon.id,g,'ordinary',1,false,HELD_STRIKE).length);
 return target&&{targetId:target.id,weaponId:weapon.id};
}
/** What an ally on the way adds to a long Strike. */
export function longStrikeDamage(attacker:Combatant,target:Combatant,state:readonly Combatant[]){
 const rule=longStrikeRule(attacker);
 return rule&&state.some(c=>c.side===attacker.side&&c.id!==attacker.id&&c.id!==target.id&&!c.defeated&&c.traits?.some(t=>t.toLowerCase()===rule.through.trait)&&standsBetween(attacker,target,c))?[{category:'ordinary' as const,damageType:rule.through.type,formula:rule.through.formula}]:[];
}
/** Worth it at a foe out of its ordinary reach, or through an ally. */
export function chooseLongStrike(actor:Combatant,state:readonly Combatant[],g:StrikeGeometry):{targetId:string;weaponId:string}|undefined{
 const rule=longStrikeRule(actor),weapons=rule?actor.weapons.filter(w=>w.name===rule.weapon&&!w.isRanged):[];
 if(!rule||weapons.length!==1||actor.actionsRemaining<1||actor.attacksThisTurn>=2)return;
 const legal=state.filter(t=>t.side==='pc'&&!t.defeated&&unseenStateFor(t,actor)!=='undetected'&&!strikePilotIssues(state,actor.id,t.id,weapons[0].id,g,'ordinary',1,false,LONG_STRIKE).length);
 const near=state.some(t=>t.side==='pc'&&!t.defeated&&creatureDistanceFt(actor,t)<=meleeReachFt(actor,weapons[0]));
 const target=legal.find(t=>longStrikeDamage(actor,t,state).length)??(near?undefined:legal[0]);
 return target&&{targetId:target.id,weaponId:weapons[0].id};
}
type SeriesBinding=NonNullable<ReturnType<typeof bindPublishedStrikeSeries>>;
export function publishedSeriesTargets(b:SeriesBinding,targets:readonly string[],weapons:readonly string[],stepTargetIds?:unknown):string[]|undefined{
 if(weapons.length<b.min||weapons.length>b.weaponIds.length||new Set(targets).size!==targets.length)return;
 if(b.followup==='disarm')return stepTargetIds===undefined&&targets.length===1&&weapons.length===b.weaponIds.length&&[...weapons].sort().join('|')===[...b.weaponIds].sort().join('|')?weapons.map(()=>targets[0]):undefined;
 if(b.mapTiming==='deferred')return stepTargetIds===undefined&&targets.length===weapons.length&&weapons.every((w,i)=>w===b.weaponIds[i])?[...targets]:undefined;
 if(weapons.length!==b.weaponIds.length||[...weapons].sort().join('|')!==[...b.weaponIds].sort().join('|'))return;
 // Keep the root target contract unique. A separate ordered allocation
 // names one already-declared recipient per child, with no unused recipients.
 if(stepTargetIds!==undefined){
  if(!Array.isArray(stepTargetIds)||stepTargetIds.length!==weapons.length||
     stepTargetIds.some(t=>typeof t!=='string'||!targets.includes(t))||
     JSON.stringify([...new Set(stepTargetIds)])!==JSON.stringify(targets))return;
  return [...stepTargetIds];
 }
 if(targets.length===1)return weapons.map(()=>targets[0]);
 if(targets.length===weapons.length)return [...targets];
}
export function publishedStrikeSeriesIssues(state:readonly Combatant[],actorId:string,targets:readonly string[],weapons:readonly string[],g:StrikeGeometry,stepTargetIds?:unknown):string[]{
 const actor=state.find(a=>a.id===actorId),b=actor&&bindPublishedStrikeSeries(actor,g);
 const steps=b&&publishedSeriesTargets(b,targets,weapons,stepTargetIds);
 if(!actor||!b||g.turnOwnerId!==actor.id||!steps)return ['Exact published Strike series, weapon and target selections required'];
 if(b.oncePerTurn&&actor.turnSourceUses?.includes(b.sourceId))return [b.name+' was already used this turn'];
 if(b.grounded&&(actor.zFt??0)>0)return [b.name+' is used only on the ground'];
 if(b.sharedShot){const [a,c]=targets.map(id=>state.find(t=>t.id===id));if(!a||!c||targets.length!==2||creatureDistanceFt(a,c)>5)return ['Shared shot requires two adjacent targets'];}
 return steps.flatMap((t,i)=>strikePilotIssues(state,actor.id,t,weapons[i],g,'subordinate',0,false,STRIKE,true));
}
export function choosePublishedStrikeSeries(actor:Combatant,state:readonly Combatant[],g:StrikeGeometry):StrikeSeriesSelection|undefined{
 const chosen=chooseSeries(actor,state,g),b=chosen&&bindPublishedStrikeSeries(actor,g);
 return chosen&&b?.cost===1?{...chosen,quick:true}:chosen;
}
function chooseSeries(actor:Combatant,state:readonly Combatant[],g:StrikeGeometry):StrikeSeriesSelection|undefined{
 const b=bindPublishedStrikeSeries(actor,g);
 if(!b||actor.actionsRemaining<b.cost||b.cost===2&&actor.attacksThisTurn!==0)return;
 if(b.oncePerTurn&&actor.turnSourceUses?.includes(b.sourceId)||b.grounded&&(actor.zFt??0)>0)return;
 const targets=state.filter(t=>t.side==='pc'&&!t.defeated&&unseenStateFor(t,actor)!=='undetected');
 if(b.followup==='disarm'){
  for(const t of targets)if(!publishedStrikeSeriesIssues(state,actor.id,[t.id],b.weaponIds,g).length)return {targetIds:[t.id],weaponIds:[...b.weaponIds]};
  return;
 }
 if(b.mapTiming==='sequential'){
  for(const t of targets)if(!publishedStrikeSeriesIssues(state,actor.id,[t.id],b.weaponIds,g).length)return {targetIds:[t.id],weaponIds:[...b.weaponIds]};
  // Each child may select a different known target, including a repeat.
  // No target-dependent dice or hidden information enter the selection.
  const steps=b.weaponIds.map(w=>targets.find(t=>!strikePilotIssues(state,actor.id,t.id,w,g,'subordinate',0,false,STRIKE,true).length)?.id);
  if(steps.every((t):t is string=>t!==undefined)){
   const unique=[...new Set(steps)];
   return {targetIds:unique,weaponIds:[...b.weaponIds],stepTargetIds:steps};
  }
  return;
 }
 // Backtrack to match different weapon reaches; no use of unknown coordinates.
 function select(ids:string[],size:number):string[]|undefined{
  if(ids.length===size)return !publishedStrikeSeriesIssues(state,actor.id,ids,b!.weaponIds.slice(0,size),g).length?ids:undefined;
  for(const t of targets)if(!ids.includes(t.id)&&!strikePilotIssues(state,actor.id,t.id,b!.weaponIds[ids.length],g,'subordinate',0,false,STRIKE,true).length){
   const next=select([...ids,t.id],size);if(next)return next;
  }
 }
 for(let n=b.weaponIds.length;n>=Math.max(2,b.min);n--){const ids=select([],n);if(ids)return {targetIds:ids,weaponIds:b.weaponIds.slice(0,n)};}
}
export function publishedStrikeSeriesRequest(id:string,actorId:string,s:StrikeSeriesSelection):ActionRequest{
 return {id,actorId,actionId:s.quick?'activity:published-flurry':'activity:published-strike-series',targetIds:s.targetIds,choices:{weaponIds:s.weaponIds,...(s.stepTargetIds===undefined?{}:{stepTargetIds:s.stepTargetIds})}};
}
