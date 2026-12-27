import type {CharacterSheet,DailyResources,ImportedFeat,InventoryItemEntry,ProficiencyRank} from '../types/pf2e';
import {classLevelFeatureRequirements,characterSourceRevision} from './characterSourceFacts';
import {lookupTactic} from './pf2eRulesCompendium';
import {isDniFeat} from './compendium/contentDni';
import {COMMANDER_BANNER_ITEM,projectCommanderBanner} from './rules/integration/commanderBanner';

/** Reviewed Battlecry! tactic action IDs and their pinned ChoiceSet tags.
 * Acquisition is separate from squad drill, preparation and combat execution. */
const basic=[
 ['Shields Up!','LAo3ERyiaHx3E8qg'],['Strike Hard!','73W3mBLXRPfeVl3G'],['Gather to Me!','URxnrN8ji84AoVup'],
 ['Reload!','NjS64g60oV74XZjq'],['Protective Screen','5yBBgZ7OCWWJsnLo'],['Passage of Lines','BfC5pWAns8PNewW3'],
 ['Shadows in the Moonlight','EZcykqDJzQyZmJ7E'],['Coordinating Maneuvers','Kp325Qf0qpF6RCDE'],
 ['Tactical Takedown','KtxzyElOleyy74Lg'],['Defensive Retreat','UJi0VYnhVSdnl9II'],
 ['Mountaineering Training','bAXkEXAlnBx78S7t'],['Double Team','c5jVVnNYlP5HB6Ob'],['End It!','lI4JCQcqvrZE2U5n'],
 ['Pincer Attack','zLFfwNmmPTND6OMO'],['Naval Training','zuTNF3UEr0ZNleqR'],
] as const;
const expert=[
 ['Buckle-Cut Blitz','3sNSr6NEVkUZ0dIr'],['Wait For It...','5stdIykWux9WHqce'],['Stupefying Raid','7HRhXh46dJVb241Y'],
 ['Take the High Ground','HUJBYqs2vTTBeZgO'],['Slip and Sizzle','OULAoPQYFoiRhjXP'],
 ['Alley-Oop','Z0HyZyvCe3Y1Chaa'],['Seek and Destroy','h3NqgU6MEEF7mgzH'],['Demoralizing Charge','q1dvlKJI2Kfegc4Y'],
] as const;
const all=[...basic,...expert];
export const COMMANDER_TACTICS='class-features:2IysodKQuf62jmd7';
export const EXPERT_TACTICIAN='class-features:ZvsiPWL9mVZk5Tz1';
type Requirement=NonNullable<ReturnType<typeof classLevelFeatureRequirements>>[number];
export function expertTacticEdge(g:Requirement){
 return g.identityResolved&&g.sourceId===EXPERT_TACTICIAN&&g.level===7&&g.choices.length===2&&
 ['firstTactic','secondTactic'].every(flag=>g.choices.some(c=>c.flag===flag)&&g.grants.some(x=>x.uuid==='{item|flags.system.rulesSelections.'+flag+'}'));
}
export function commanderTacticRecord(entry:readonly [string,string],level:number):ImportedFeat|undefined{
 const [name,id]=entry,t=lookupTactic(name);
 const book=['5stdIykWux9WHqce','h3NqgU6MEEF7mgzH'].includes(id)?"Pathfinder #223: Hell's Destiny":'Pathfinder Battlecry!';
 if(!t||t.n!==name||t.src!==book||!t.rm||!['1','2','3'].includes(t.a))return;
 return {id:'commander-tactic:'+id,name,category:'Feature',level,actions:Number(t.a) as 1|2|3,
  publishedFeatSourceId:'actions:'+id,sourceBook:t.src,traits:t.t,rulesText:t.d,
  summary:'Folio tactic acquired; squad drill and execution require manual adjudication.',ruleStatus:'resolved'};
}
export function commanderArchetypeTacticPool(includeExpert:boolean){
 const pool=includeExpert?all:basic;
 return pool.flatMap(e=>commanderTacticRecord(e,includeExpert?7:1)?[{entry:e,id:'actions:'+e[1],name:e[0],expert:!basic.some(b=>b[1]===e[1])}]:[])
  .sort((a,b)=>a.name.localeCompare(b.name));
}
const tacticRecord=commanderTacticRecord;
export function commanderTacticChoices(level:number){
 return (level>=7?all:basic).flatMap(e=>tacticRecord(e,level>=7?7:1)?[{id:'actions:'+e[1],name:e[0],expert:!basic.some(b=>b[1]===e[1])}]:[]);
}
export function defaultCommanderTacticIds(level:number){
 return [...basic.slice(0,5),...(level>=7?expert.slice(0,2):[])].map(e=>'actions:'+e[1]);
}
export function selectedCommanderFolio(level:number,ids=defaultCommanderTacticIds(level)):ImportedFeat[]|undefined{
 const count=level>=7?7:5;
 if(!Array.isArray(ids)||ids.length!==count||new Set(ids).size!==count)return;
 const entries=ids.map((id,i)=>(i<5?basic:all).find(e=>'actions:'+e[1]===id));
 if(entries.some(e=>!e))return;
 const records=entries.map((e,i)=>tacticRecord(e!,i<5?1:7));
 return records.every((r):r is ImportedFeat=>!!r)?records:undefined;
}
export function defaultCommanderFolio(level:number){return selectedCommanderFolio(level)??[];}
/** Native folios are acquired action sources. The daily ledger contains
 * names for the existing UI, but a name alone cannot add a native tactic. */
type CommanderOwner=Pick<CharacterSheet,'source'|'className'|'level'|'feats'>;
function ownsTacticParent(pc:CommanderOwner,id:string,level:number){
 const edge=classLevelFeatureRequirements('Commander',level)?.find(g=>g.sourceId===id&&g.identityResolved);
 const matches=pc.feats.filter(f=>f.publishedFeatSourceId===id);
 const f=matches[0];
 return !!edge&&matches.length===1&&pc.level>=level&&f.category==='Feature'&&f.level===level&&f.actions==='passive'&&
  !f.isFreeArchetype&&!f.dailyChoice&&(!f.sourceLink||f.sourceLink.documentId===id&&f.sourceLink.revision===characterSourceRevision);
}
function baseCommanderTacticNames(pc:CommanderOwner):string[]{
 if(pc.source!=='builder'||pc.className!=='Commander'||!ownsTacticParent(pc,COMMANDER_TACTICS,1))return [];
 return pc.feats.flatMap(f=>{
  const entry=all.find(e=>f.publishedFeatSourceId==='actions:'+e[1]&&f.name===e[0]);
  if(!entry||f.category!=='Feature'||f.level>pc.level||!(f.level===1&&basic.some(e=>e[1]===entry[1])||f.level===7&&ownsTacticParent(pc,EXPERT_TACTICIAN,7))||
     f.isFreeArchetype||f.dailyChoice||f.sourceLink&&(f.sourceLink.documentId!==f.publishedFeatSourceId||f.sourceLink.revision!==characterSourceRevision)||
     pc.feats.filter(x=>x.publishedFeatSourceId===f.publishedFeatSourceId).length!==1)return [];
  const edge=classLevelFeatureRequirements('Commander',f.level)?.find(g=>g.sourceId===(f.level===1?COMMANDER_TACTICS:EXPERT_TACTICIAN)&&g.identityResolved);
  const parent=edge?'class-edge:'+edge.classId+':'+edge.edge:undefined;
  const tagged=!!parent&&pc.feats.some(p=>p.id===parent&&p.publishedFeatSourceId===edge!.sourceId)&&f.id===parent+':grant:'+f.publishedFeatSourceId;
  if(!tagged&&f.id!=='commander-tactic:'+entry[1])return [];
  const canonical=tacticRecord(entry,f.level);
  return canonical&&canonical.actions===f.actions?[entry[0]]:[];
 }).slice(0,5+[7,15,19].filter(l=>pc.level>=l).length*2);
}
export const TACTICAL_EXPANSION='feats:7CbjQCIEiGRp9Q2n';
/** Each repeatable acquisition records exactly two distinct eligible tactics.
 * Do not silently fill a missing selection or accept names from the daily ledger. */
export function expandedCommanderTacticNames(pc:CommanderOwner):string[]{
 const base=baseCommanderTacticNames(pc),seen=new Set(base),added:string[]=[];
 if(base.length<5||isDniFeat('Tactical Expansion',TACTICAL_EXPANSION))return [];
 const feats=pc.feats.filter(f=>f.category==='Class'&&f.level>=2&&f.level<=pc.level&&f.publishedFeatSourceId===TACTICAL_EXPANSION&&
   f.name==='Tactical Expansion'&&!f.isFreeArchetype&&!f.dailyChoice&&(!f.sourceLink||f.sourceLink.documentId===TACTICAL_EXPANSION&&f.sourceLink.revision===characterSourceRevision)).sort((a,b)=>a.level-b.level);
 for(const f of feats){
  const pair=f.extra?.split(' + '),pool=commanderTacticChoices(f.level);
  if(!pair||pair.length!==2||pair[0]===pair[1]||pair.some(n=>seen.has(n)||!pool.some(t=>t.name===n)))continue;
  for(const n of pair){seen.add(n);added.push(n);}
 }
 return added;
}
export function ownedCommanderTacticNames(pc:CommanderOwner):string[]{return [...baseCommanderTacticNames(pc),...expandedCommanderTacticNames(pc)];}
export function commanderExpansionOptions(pc:CommanderOwner):string[]{
 const base=baseCommanderTacticNames(pc);
 if(base.length<5||pc.level<2||isDniFeat('Tactical Expansion',TACTICAL_EXPANSION))return [];
 const owned=new Set(ownedCommanderTacticNames(pc));
 const pool=commanderTacticChoices(pc.level).filter(t=>!owned.has(t.name));
 return pool.flatMap((a,i)=>pool.slice(i+1).map(b=>a.name+' + '+b.name));
}
export function expandedCommanderTacticGranted(pc:CommanderOwner,id:string,cost:number):boolean{
 const names=expandedCommanderTacticNames(pc),entry=all.find(e=>'actions:'+e[1]===id&&names.includes(e[0]));
 return !!entry&&tacticRecord(entry,pc.level)?.actions===cost;
}
function pairs(pc:CharacterSheet){
 if(pc.source!=='builder'||pc.className!=='Commander'||pc.level!==6)return [];
 const names=new Set(ownedCommanderTacticNames(pc));
 const owned=new Set(all.filter(e=>names.has(e[0])).map(e=>'actions:'+e[1]));
 if(basic.filter(e=>owned.has('actions:'+e[1])).length<5)return [];
 const available=[...expert,...basic].filter(e=>!owned.has('actions:'+e[1])&&tacticRecord(e,7));
 return available.flatMap((first,i)=>available.slice(i+1).map(second=>({value:first[0]+' + '+second[0],entries:[first,second]})));
}
export function expertTacticOptions(pc:CharacterSheet){return pairs(pc).map(p=>p.value);}
export function settleExpertTactics(pc:CharacterSheet,staged:CharacterSheet,value:string){
 const pair=pairs(pc).find(p=>p.value===value);
 if(!pair||staged.id!==pc.id||staged.className!=='Commander'||staged.level!==7)return;
 const children=pair.entries.map(e=>tacticRecord(e,7));
 if(children.some(f=>!f||staged.feats.some(owned=>owned.publishedFeatSourceId===f.publishedFeatSourceId)))return;
 // Preserve the existing daily preparation. The increased capacity is not a
 // daily reset, and does not automatically drill any additional squadmate.
 return {children:children as ImportedFeat[]};
}
export function warfareLoreRank(level:number):ProficiencyRank{return level>=15?8:level>=7?6:level>=3?4:2;}
export function withCommanderWarfareLore(lores:CharacterSheet['lores'],level:number,intelligence:number){
 const existing=lores.find(l=>l.name.trim().toLowerCase()==='warfare lore');
 const profRank=Math.max(existing?.profRank??0,warfareLoreRank(level)) as ProficiencyRank;
 return [...lores.filter(l=>l!==existing),{name:'Warfare Lore',profRank,modifier:existing?existing.modifier+profRank-existing.profRank:level+intelligence+profRank}];
}

export const COMMANDER_BANNER='class-features:8NtRuNYGiU2iTwgL';
export const BANNER_ITEM_ID=COMMANDER_BANNER_ITEM;
export const WORN_BANNER_OPTION=COMMANDER_BANNER+':worn-banner';
export function startingCommanderBanner():InventoryItemEntry{
 return {id:BANNER_ITEM_ID,name:"Commander's Banner",category:'held',carryState:'worn',quantity:1,hands:1,bulk:0.1,bulkVerified:true,priceGp:0,notes:'Class-granted custom banner worn on a backpack pole.'};
}
export function hasWornCommanderBanner(pc:CharacterSheet):boolean{
 return projectCommanderBanner(pc)?.worn===true;
}
export function commanderSquadLimit(pc:Pick<CharacterSheet,'attributes'>){return Math.max(0,2+pc.attributes.int);}
export function commanderSquadmates(pc:CharacterSheet,party:readonly CharacterSheet[],daily:DailyResources):string[]{
 const legal=party.filter(a=>a.id!==pc.id).map(a=>a.id),limit=commanderSquadLimit(pc);
 return [...new Set(daily.commanderSquadmateIds??daily.squadmateIds??legal.slice(0,limit))].filter(id=>legal.includes(id)).slice(0,limit);
}
export function toggleCommanderSquadmate(pc:CharacterSheet,party:readonly CharacterSheet[],daily:DailyResources,id:string):DailyResources{
 if(pc.className!=='Commander'||!party.some(a=>a.id===id&&a.id!==pc.id))return daily;
 const selected=commanderSquadmates(pc,party,daily);
 if(selected.includes(id))return {...daily,squadmateIds:selected.filter(x=>x!==id),commanderSquadmateIds:selected.filter(x=>x!==id)};
 return selected.length<commanderSquadLimit(pc)?{...daily,squadmateIds:[...selected,id],commanderSquadmateIds:[...selected,id]}:daily;
}
