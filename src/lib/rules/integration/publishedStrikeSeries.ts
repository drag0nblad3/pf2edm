import {creatureDistanceFt} from '../combat/gridGeometry';
import type {Combatant} from '../../../types/pf2e';
import type {ActionRequest} from '../core/contracts';
import {lookupCreature} from '../../bestiary';
import {projectEnemyTemplate} from '../../pf2eRules';
import {templateStrike} from '../core/creatureTemplate';
import {samePublishedRangedWeapon} from './strikeTraitAdmission';
import {STRIKE,strikePilotIssues,type StrikeGeometry} from './atomicStrike';
import {unseenStateFor} from '../combat/conditionState';

/** Exact reviewed declarations from the pinned creature/action occurrences.
 * One activity plan for all rows; no content-specific execution or MAP math. */
const profiles=[
 {root:'pathfinder-npc-core:liMzj39g48s8ZtIf',item:'FyFIRoWjKDG22nQw',name:'Full Bore',text:"The sniper makes an arquebus Strike against two creatures that are adjacent to each other. The attack ignores any lesser cover one target provides the other. Roll damage once, and apply it to each creature the sniper hits. This counts as two attacks when determining the sniper's multiple attack penalty.",weapons:['Arquebus','Arquebus'],min:2,penalty:0,count:'each',timing:'deferred',sharedShot:true,adjacent:true},
 {root:'pathfinder-npc-core:bMKM6SKTBN8M4I8K',item:'5iTqDt4fDSnYuJIg',name:'Dual Disarm',text:'The captain makes two Strikes, one with their rapier and one with their main-gauche (in either order). If both Strikes hit, the ship captain can attempt to [[/act disarm]] the target. Their multiple attack penalty increases only after all the attacks are made.',weapons:['Rapier','Main-Gauche'],min:2,penalty:0,count:'each',timing:'deferred',followup:'disarm'},
 {root:'pathfinder-monster-core:vRAdYovWcy2euwuL',item:'oB9Lh7ZFScaG3Z04',name:'Hungry Flurry',text:"The flytrap makes two leaf Strikes at a -2 penalty, each against a different target. These attacks count toward the flytrap's multiple attack penalty, but the multiple attack penalty doesn't increase until after it makes all its attacks.",weapons:['Leaf','Leaf'],min:2,penalty:-2,count:'each',timing:'deferred'},
 {root:'pathfinder-monster-core-2:RcUtyItT8AAKVpXM',item:'EJbqbj8fZI2J3zPR',name:'Barbed Cirri',text:"The aqudel makes up to four cirrus Strikes, each against a diferent target. These attacks count toward the aqudel's multiple attack penalty, but the multiple attack penalty doesn't increase until after they makes all of their attacks.",weapons:['Cirrus','Cirrus','Cirrus','Cirrus'],min:1,penalty:0,count:'each',timing:'deferred'},
 {root:'pathfinder-monster-core:bVn0EUj4xrOWjtna',item:'pEpgPRttHusG3elF',name:'Three-Headed Strike',text:"The chimera makes a Strike with its dragon jaws, lion jaws, and goat horns, each at a -2 penalty and targeting a different creature. These Strikes count as only one attack for the chimera's multiple attack penalty, and the penalty doesn't increase until after it has made all three attacks.",weapons:['Dragon Jaws','Lion Jaws','Goat Horns'],min:3,penalty:-2,count:'one',timing:'deferred'},
 {root:'pathfinder-monster-core:nMC9d7ORMz3cdaHa',item:'GsSxwd5EPNBqxdWC',name:'Draconic Frenzy',text:'The river drake makes one Fangs Strike and two Tail Strikes in any order.',weapons:['Fangs','Tail','Tail'],min:3,penalty:0,count:'each',timing:'sequential'},
 {root:'pathfinder-monster-core:qlxVPpwVFw5qIVQM',item:'IuK4DrLEyP6BmKi2',name:'Draconic Frenzy',text:'The flame drake makes two Fangs Strikes and one Tail Strike in any order.',weapons:['Fangs','Fangs','Tail'],min:3,penalty:0,count:'each',timing:'sequential'},
 {root:'pathfinder-monster-core:aYDbWuOj66nve8r4',item:'rw75XVfj9XlY7JGq',name:'Draconic Frenzy',text:'The jungle drake makes one Fangs Strike and two Stinger Strikes in any order.',weapons:['Fangs','Stinger','Stinger'],min:3,penalty:0,count:'each',timing:'sequential'},
 {root:'pathfinder-monster-core:2SixuEUfKpEyfOEY',item:'QmJkEvQgW1G9i7g9',name:'Draconic Frenzy',text:'The frost drake makes two Fangs Strikes and one Tail Strike in any order.',weapons:['Fangs','Fangs','Tail'],min:3,penalty:0,count:'each',timing:'sequential'},
 {root:'pathfinder-monster-core:7Uf4Q9w3dCDEV30e',item:'aJ5Jw0ozWjNooF13',name:'Draconic Frenzy',text:"The dragon makes two claw Strikes and one wing Strike in any order.",weapons:["Claw","Claw","Wing"],min:3,penalty:0,count:'each',timing:'sequential'},
 {root:'pathfinder-monster-core-2:X4zhNBhgxE74TPb5',item:'foIbgbTavh92IEGM',name:'Draconic Frenzy',text:"The dragon makes two claw Strikes and one tail Strike in any order.",weapons:["Claw","Claw","Tail"],min:3,penalty:0,count:'each',timing:'sequential'},
 {root:'pathfinder-monster-core:DQbHmsmYuodcQ2KC',item:'IUwmirxfv4K0PcJf',name:'Draconic Frenzy',text:"The dragon makes two claw Strikes and one tail Strike in any order.",weapons:["Claw","Claw","Tail"],min:3,penalty:0,count:'each',timing:'sequential'},
 {root:'pathfinder-monster-core:5lbXQ6MSn4AndglU',item:'Iv8LMCTGw5NLD5aD',name:'Draconic Frenzy',text:"The dragon makes two claw Strikes and one horn Strike in any order.",weapons:["Claw","Claw","Horn"],min:3,penalty:0,count:'each',timing:'sequential'},
 {root:'pathfinder-monster-core-2:EhDNktwbMsq9C4yl',item:'Zhqu3PdvrWKykPMZ',name:'Draconic Frenzy',text:"The dragon makes two claw strikes and one tail strike in any order.",weapons:["Claw","Claw","Tail"],min:3,penalty:0,count:'each',timing:'sequential'},
 {root:'pathfinder-monster-core-2:Z3qKSY1HK2wP9UVl',item:'tFsdlv6jCbltJ3u3',name:'Draconic Frenzy',text:"The dragon makes two claw Strikes and one tail Strike in any order.",weapons:["Claws","Claws","Tail"],min:3,penalty:0,count:'each',timing:'sequential'},
 {root:'pathfinder-monster-core:kLhBdqKOMHDGjdFz',item:'Vst7qvKg3u5uhWKG',name:'Draconic Frenzy',text:"The dragon turtle makes two Claw Strikes and one Jaws Strike in any order.",weapons:["Claw","Claw","Jaws"],min:3,penalty:0,count:'each',timing:'sequential'},
 {root:'pathfinder-monster-core:8JbgbskxcU0EloJX',item:'WMdK1rdUjXn9ZjQJ',name:'Draconic Frenzy',text:"The dragon makes two claw Strikes and one tail Strike in any order.",weapons:["Claws","Claws","Tail"],min:3,penalty:0,count:'each',timing:'sequential'},
 {root:'pathfinder-monster-core-2:Akp3E1BEO0pTsTWY',item:'O6kyu3EStwpikOKy',name:'Draconic Frenzy',text:"The dragon makes two claw Strikes and one tail Strike in any order.",weapons:["Claw","Claw","Tail"],min:3,penalty:0,count:'each',timing:'sequential'},
 {root:'pathfinder-monster-core-2:vj3LHkt40wGtJ3W1',item:'jJAaOJxctRpOQvaI',name:'Draconic Frenzy',text:"The dragon makes two claw Strikes and one wing Strike in any order.",weapons:["Claw","Claw","Wing"],min:3,penalty:0,count:'each',timing:'sequential'},
 {root:'pathfinder-monster-core:6IBevff4lJOFl539',item:'1UjhkCYjIvtSrb71',name:'Draconic Frenzy',text:"The dragon makes two claw Strikes and one wing Strike in any order.",weapons:["Claws","Claws","Wing"],min:3,penalty:0,count:'each',timing:'sequential'},
 {root:'pathfinder-monster-core:qtwhQEehDrMoWusV',item:'wlFjZPNirGsmZHEX',name:'Draconic Frenzy',text:"The dragon makes two claw Strikes and one tail Strike in any order.",weapons:["Claw","Claw","Tail"],min:3,penalty:0,count:'each',timing:'sequential'},
 {root:'pathfinder-monster-core-2:wjcBIL5AuLGaYYXV',item:'Vwzh2ZT18smQFh7V',name:'Draconic Frenzy',text:"The dragon makes two claw Strikes and one tail Strike in any order.",weapons:["Claw","Claw","Tail"],min:3,penalty:0,count:'each',timing:'sequential'},
 {root:'pathfinder-monster-core:CXoAvRxBt3bJ5IZQ',item:'HCxDD7AHLDXLnBaG',name:'Draconic Frenzy',text:"The dragon makes two claw Strikes and one tail Strike in any order.",weapons:["Claw","Claw","Tail"],min:3,penalty:0,count:'each',timing:'sequential'},
] as const;
export type StrikeSeriesSelection={targetIds:string[];weaponIds:string[];stepTargetIds?:string[]};
const prefix='Published rule (manual unless separately automated): ';
const normalize=(s:string)=>s.trim().replace(/\s+/g,' ');
export function bindPublishedStrikeSeries(actor:Combatant,g:StrikeGeometry){
 const placements=g.encounter.enemies?.filter(e=>e.id===actor.sourceEnemyId)??[],placed=placements[0];
 if(actor.side!=='enemy'||placements.length!==1||!placed.compendiumId||actor.id!=='comb-en-'+placed.id+'-'+g.encounter.enemies.indexOf(placed))return;
 const source=lookupCreature(placed.compendiumId),p=profiles.find(p=>p.root===source?.id);
 if(!source||!p)return;
 const projection=projectEnemyTemplate(actor,g.encounter,source.level);
 if(!projection)return;
 const rows=source.abilities.filter(a=>a.name===p.name&&a.action==='action'&&a.actions===2&&!a.traits.length&&normalize(a.text)===p.text);
 if(rows.length!==1)return;
 const slug=rows[0].slug??p.name.toLowerCase().replace(/\s+/g,'-');
 const owned=(a:typeof actor.abilities)=>a?.filter(v=>v.ruleSlug===slug&&v.name===p.name&&v.actions===2&&v.type==='manual'&&!v.traits?.length&&normalize(v.description)===prefix+p.text)??[];
 if(owned(actor.abilities).length!==1||owned(projection.effective.abilities).length!==1)return;
 const weaponIds:string[]=[];
 for(const name of p.weapons){
  const matches=source.strikes.filter(w=>w.name===name&&(('sharedShot' in p)?w.isRanged:!w.isRanged)),w=matches[0];
  if(matches.length!==1)return;
  const live=actor.weapons.filter(v=>v.id===w.id),authored=placed.weapons.filter(v=>v.id===w.id);
  if(live.length!==1||authored.length!==1||!samePublishedRangedWeapon(templateStrike(w,projection.template),live[0])||!samePublishedRangedWeapon(templateStrike(w,placed.appliedTemplate??'none'),authored[0]))return;
  weaponIds.push(w.id);
 }
 return {sourceId:p.root+'/item:'+p.item,name:p.name,weaponIds,min:p.min,penalty:p.penalty,mapCount:p.count,mapTiming:p.timing,...('sharedShot' in p?{sharedShot:true as const}:{}),...('followup' in p?{followup:p.followup}: {})};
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
 if(b.sharedShot){const [a,c]=targets.map(id=>state.find(t=>t.id===id));if(!a||!c||targets.length!==2||creatureDistanceFt(a,c)>5)return ['Shared shot requires two adjacent targets'];}
 return steps.flatMap((t,i)=>strikePilotIssues(state,actor.id,t,weapons[i],g,'subordinate',0,false,STRIKE,true));
}
export function choosePublishedStrikeSeries(actor:Combatant,state:readonly Combatant[],g:StrikeGeometry):StrikeSeriesSelection|undefined{
 if(actor.actionsRemaining<2||actor.attacksThisTurn!==0)return;
 const b=bindPublishedStrikeSeries(actor,g);if(!b)return;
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
 return {id,actorId,actionId:'activity:published-strike-series',targetIds:s.targetIds,choices:{weaponIds:s.weaponIds,...(s.stepTargetIds===undefined?{}:{stepTargetIds:s.stepTargetIds})}};
}
