import type {Combatant} from '../../../types/pf2e';
import type {ActionRequest} from '../core/contracts';
import {lookupCreature} from '../../bestiary';
import {samePublishedRangedWeapon} from './strikeTraitAdmission';
import {STRIKE,strikePilotIssues,type StrikeGeometry} from './atomicStrike';
import {unseenStateFor} from '../combat/conditionState';

/** Exact reviewed declarations from the pinned creature/action occurrences.
 * One activity plan for all rows; no content-specific execution or MAP math. */
const profiles=[
 {root:'pathfinder-monster-core:vRAdYovWcy2euwuL',item:'oB9Lh7ZFScaG3Z04',name:'Hungry Flurry',text:"The flytrap makes two leaf Strikes at a -2 penalty, each against a different target. These attacks count toward the flytrap's multiple attack penalty, but the multiple attack penalty doesn't increase until after it makes all its attacks.",weapons:['Leaf','Leaf'],min:2,penalty:-2,count:'each',timing:'deferred'},
 {root:'pathfinder-monster-core-2:RcUtyItT8AAKVpXM',item:'EJbqbj8fZI2J3zPR',name:'Barbed Cirri',text:"The aqudel makes up to four cirrus Strikes, each against a diferent target. These attacks count toward the aqudel's multiple attack penalty, but the multiple attack penalty doesn't increase until after they makes all of their attacks.",weapons:['Cirrus','Cirrus','Cirrus','Cirrus'],min:1,penalty:0,count:'each',timing:'deferred'},
 {root:'pathfinder-monster-core:bVn0EUj4xrOWjtna',item:'pEpgPRttHusG3elF',name:'Three-Headed Strike',text:"The chimera makes a Strike with its dragon jaws, lion jaws, and goat horns, each at a -2 penalty and targeting a different creature. These Strikes count as only one attack for the chimera's multiple attack penalty, and the penalty doesn't increase until after it has made all three attacks.",weapons:['Dragon Jaws','Lion Jaws','Goat Horns'],min:3,penalty:-2,count:'one',timing:'deferred'},
 {root:'pathfinder-monster-core:nMC9d7ORMz3cdaHa',item:'GsSxwd5EPNBqxdWC',name:'Draconic Frenzy',text:'The river drake makes one Fangs Strike and two Tail Strikes in any order.',weapons:['Fangs','Tail','Tail'],min:3,penalty:0,count:'each',timing:'sequential'},
 {root:'pathfinder-monster-core:qlxVPpwVFw5qIVQM',item:'IuK4DrLEyP6BmKi2',name:'Draconic Frenzy',text:'The flame drake makes two Fangs Strikes and one Tail Strike in any order.',weapons:['Fangs','Fangs','Tail'],min:3,penalty:0,count:'each',timing:'sequential'},
 {root:'pathfinder-monster-core:aYDbWuOj66nve8r4',item:'rw75XVfj9XlY7JGq',name:'Draconic Frenzy',text:'The jungle drake makes one Fangs Strike and two Stinger Strikes in any order.',weapons:['Fangs','Stinger','Stinger'],min:3,penalty:0,count:'each',timing:'sequential'},
 {root:'pathfinder-monster-core:2SixuEUfKpEyfOEY',item:'QmJkEvQgW1G9i7g9',name:'Draconic Frenzy',text:'The frost drake makes two Fangs Strikes and one Tail Strike in any order.',weapons:['Fangs','Fangs','Tail'],min:3,penalty:0,count:'each',timing:'sequential'},
] as const;
export type StrikeSeriesSelection={targetIds:string[];weaponIds:string[]};
const prefix='Published rule (manual unless separately automated): ';
const normalize=(s:string)=>s.trim().replace(/\s+/g,' ');
export function bindPublishedStrikeSeries(actor:Combatant,g:StrikeGeometry){
 const placements=g.encounter.enemies?.filter(e=>e.id===actor.sourceEnemyId)??[],placed=placements[0];
 if(actor.side!=='enemy'||placements.length!==1||!placed.compendiumId||placed.appliedTemplate||actor.id!=='comb-en-'+placed.id+'-'+g.encounter.enemies.indexOf(placed))return;
 const source=lookupCreature(placed.compendiumId),p=profiles.find(p=>p.root===source?.id);
 if(!source||!p||actor.level!==source.level||placed.level!==source.level)return;
 const rows=source.abilities.filter(a=>a.name===p.name&&a.action==='action'&&a.actions===2&&!a.traits.length&&normalize(a.text)===p.text);
 if(rows.length!==1)return;
 const slug=rows[0].slug??p.name.toLowerCase().replace(/\s+/g,'-');
 const owned=(a:typeof actor.abilities)=>a?.filter(v=>v.ruleSlug===slug&&v.name===p.name&&v.actions===2&&v.type==='manual'&&!v.traits?.length&&normalize(v.description)===prefix+p.text)??[];
 if(owned(actor.abilities).length!==1||owned(placed.abilities).length!==1)return;
 const weaponIds:string[]=[];
 for(const name of p.weapons){
  const matches=source.strikes.filter(w=>w.name===name&&!w.isRanged),w=matches[0];
  if(matches.length!==1)return;
  const live=actor.weapons.filter(v=>v.id===w.id),authored=placed.weapons.filter(v=>v.id===w.id);
  if(live.length!==1||authored.length!==1||!samePublishedRangedWeapon(w,live[0])||!samePublishedRangedWeapon(w,authored[0]))return;
  weaponIds.push(w.id);
 }
 return {sourceId:p.root+'/item:'+p.item,name:p.name,weaponIds,min:p.min,penalty:p.penalty,mapCount:p.count,mapTiming:p.timing};
}
type SeriesBinding=NonNullable<ReturnType<typeof bindPublishedStrikeSeries>>;
export function publishedSeriesTargets(b:SeriesBinding,targets:readonly string[],weapons:readonly string[],stepTargets?:unknown):string[]|undefined{
 if(weapons.length<b.min||weapons.length>b.weaponIds.length||new Set(targets).size!==targets.length)return;
 if(b.mapTiming==='deferred')return stepTargets===undefined&&targets.length===weapons.length&&weapons.every((w,i)=>w===b.weaponIds[i])?[...targets]:undefined;
 if(weapons.length!==b.weaponIds.length||[...weapons].sort().join('|')!==[...b.weaponIds].sort().join('|'))return;
 // Root targets remain unique; explicit child allocation may repeat a target.
 if(stepTargets!==undefined){
  if(!Array.isArray(stepTargets)||stepTargets.length!==weapons.length||!stepTargets.every(t=>typeof t==='string'&&targets.includes(t)))return;
  if(new Set(stepTargets).size!==targets.length)return;
  return [...stepTargets];
 }
 if(targets.length===1)return weapons.map(()=>targets[0]);
 if(targets.length===weapons.length)return [...targets];
}
export function publishedStrikeSeriesIssues(state:readonly Combatant[],actorId:string,targets:readonly string[],weapons:readonly string[],g:StrikeGeometry,stepTargets?:unknown):string[]{
 const actor=state.find(a=>a.id===actorId),b=actor&&bindPublishedStrikeSeries(actor,g);
 const steps=b&&publishedSeriesTargets(b,targets,weapons,stepTargets);
 if(!actor||!b||g.turnOwnerId!==actor.id||!steps)return ['Exact published Strike series, weapon and target selections required'];
 return steps.flatMap((t,i)=>strikePilotIssues(state,actor.id,t,weapons[i],g,'subordinate',0,false,STRIKE,true));
}
export function choosePublishedStrikeSeries(actor:Combatant,state:readonly Combatant[],g:StrikeGeometry):StrikeSeriesSelection|undefined{
 if(actor.actionsRemaining<2||actor.attacksThisTurn!==0)return;
 const b=bindPublishedStrikeSeries(actor,g);if(!b)return;
 const targets=state.filter(t=>t.side==='pc'&&!t.defeated&&unseenStateFor(t,actor)!=='undetected');
 if(b.mapTiming==='sequential'){
  for(const t of targets)if(!publishedStrikeSeriesIssues(state,actor.id,[t.id],b.weaponIds,g).length)return {targetIds:[t.id],weaponIds:[...b.weaponIds]};
  // Each weapon can independently select a reachable, known target. Do not
  // require three distinct creatures when only two can be reached.
  const allocation=b.weaponIds.map(w=>targets.find(t=>!strikePilotIssues(state,actor.id,t.id,w,g,'subordinate',0,false,STRIKE,true).length)?.id);
  if(allocation.every((t):t is string=>t!==undefined)&&!publishedStrikeSeriesIssues(state,actor.id,[...new Set(allocation)],b.weaponIds,g,allocation).length)
   return {targetIds:allocation,weaponIds:[...b.weaponIds]};
  return;
 }
 // Backtrack to match different weapon reaches; no use of unknown coordinates.
 function select(ids:string[],size:number):string[]|undefined{
  if(ids.length===size)return ids;
  for(const t of targets)if(!ids.includes(t.id)&&!strikePilotIssues(state,actor.id,t.id,b!.weaponIds[ids.length],g,'subordinate',0,false,STRIKE,true).length){
   const next=select([...ids,t.id],size);if(next)return next;
  }
 }
 for(let n=b.weaponIds.length;n>=Math.max(2,b.min);n--){const ids=select([],n);if(ids)return {targetIds:ids,weaponIds:b.weaponIds.slice(0,n)};}
}
export function publishedStrikeSeriesRequest(id:string,actorId:string,s:StrikeSeriesSelection):ActionRequest{
 const targetIds=[...new Set(s.targetIds)];
 return {id,actorId,actionId:'activity:published-strike-series',targetIds,choices:{weaponIds:[...s.weaponIds],...(targetIds.length!==s.targetIds.length?{stepTargetIds:[...s.targetIds]}:{})}};
}
