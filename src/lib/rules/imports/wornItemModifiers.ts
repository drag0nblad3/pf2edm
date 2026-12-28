import {memoizeText} from '../../textKeys';
import {isAeonStone,investedSocketPairs,resonantStone} from '../../aeonStoneSockets';
import type { CharacterSheet,Combatant,InventoryItemEntry,SkillKey,WornSaveState,WornSaveAcquisition,WornSkillState,WeaponAttack } from '../../../types/pf2e';
import { stackModifiers,type NumericModifier } from '../resolution/modifiers';
import {hoodFact,targetDistanceFact} from './wornRules';
import {staffEquipmentSource} from '../spellcasting/staffEquipment';
import {wieldedItem,type WieldedItem,activeWornSource,aidsWearer,guardsWearer,wornCatalog,wornItem,wornMatches,wornResonance,wornRevision,type WornCatalogItem} from './wornCatalog';
import {ALL_SKILLS} from '../../pf2eRules';
import {eidolonBaseStatistics} from '../../eidolonPresets';
import {armorSpellheart} from '../effects/spellhearts';
import {confirmedEidolonInvestment} from './eidolonInvestmentSource';
import {sharedEidolonResilient} from './eidolonEquipment';
import {ownsLowLevelSource} from '../exploration/lowLevelSkillFeats';
import { explicitRuneTier } from './equipmentProvenance';
export type WornSkillSelector=SkillKey|'perception';
type Selector=WornSkillSelector;
type WornOwner=Pick<CharacterSheet,'equipment'|'wornItemRules'|'passiveItemBase'|'inventory'>&Partial<Pick<CharacterSheet,'keptUp'|'level'|'feats'|'attributes'>>;
export interface WornCheckTarget {traits?:readonly string[];state?:string;distanceFt?:number}
export interface WornCheckContext {/** The hood of a worn item is up. */hoodUp?:boolean;defense?:boolean;action?:string;auditory?:boolean;visual?:boolean;target?:WornCheckTarget;itemTraits?:readonly string[]}
const norm=memoizeText(name=>name.trim().toLowerCase().replace(/[’‘]/g,"'").replace(/\s*\(×\d+\)$/,'').replace(/\s+/g,' '));
export const ownedWornItemSources=(pc:WornOwner)=>{
 const names=new Set(pc.equipment.map(norm));
 return wornCatalog.filter(x=>names.has(norm(x.name)));
};
/** One capacity for live worn sources, physical inventory, linked items and
 * the daily spend ledger. The feat never resets investments already used. */
export function investmentLimit(pc:Partial<Pick<CharacterSheet,'level'|'feats'|'attributes'>>):number{
 return (pc.attributes?.cha??0)>=3&&ownsLowLevelSource({level:pc.level??0,feats:pc.feats},'feats:4vu6P3cYoOOeUbLK',11,'General')?12:10;
}
export function activeWornItems(pc:WornOwner){
 const active:WornCatalogItem[]=[],issues:string[]=[];
 if(pc.passiveItemBase!=='pathbuilder-skill-perception-v1')return {active,issues:['Unknown item bonus provenance']};
 const owned=ownedWornItemSources(pc),seen=new Set<string>(),usedNames=new Set<string>(),slots=new Set<string>();
 let invested=0;
 for(const choice of pc.wornItemRules??[]){
   if(seen.has(choice.sourceId))continue;seen.add(choice.sourceId);
   const item=owned.find(x=>x.id===choice.sourceId);
   if(!item){issues.push('Unowned item: '+choice.sourceId);continue;}
   if(pc.inventory?.some(i=>i.equipmentSourceId===item.id&&isAeonStone(i))&&!pc.inventory.some(i=>i.equipmentSourceId===item.id&&isAeonStone(i)&&i.invested&&i.carryState==='worn'&&(!i.aeonSocketId||resonantStone(pc.inventory??[])?.id===i.id)))continue;
   if(item.invested&&!choice.invested){issues.push('Not invested: '+item.name);continue;}
   const name=norm(item.name);
   if(usedNames.has(name)){issues.push('Duplicate item source: '+item.name);continue;}
   // General worn slots have no specific body location. Restricted slots may only
   // be occupied once; complex slot exceptions remain unautomated.
   if(item.usage!=='worn'&&slots.has(item.usage)){issues.push('Conflicting worn slot: '+item.name);continue;}
   if(item.invested&&invested>=investmentLimit(pc)){issues.push('Investment limit: '+item.name);continue;}
   usedNames.add(name);slots.add(item.usage);if(item.invested)invested++;
   active.push(item);
 }
 const stone=resonantStone(pc.inventory??[]),resonance=wornResonance(stone?.equipmentSourceId);
 if(resonance)active.push(resonance);
 const heart=armorSpellheart(pc.inventory??[]),heartItem=heart&&wornItem(heart.equipmentSourceId!);
 if(heartItem)active.push(heartItem);
 return {active,issues};
}
/** Existing valid worn items retain priority when restoring an older save.
 * Count only reviewed active records; unsupported investments stay manual.
 * A confirmed linked source may reserve one additional investment and glove slot. */
export function reviewedInvestmentUsage(pc:CharacterSheet){
 const {active}=activeWornItems(pc);
 const count=active.filter(i=>i.invested).length;
 const source=confirmedEidolonInvestment(pc);
 const issues:string[]=[];
 if((pc.eidolonInvestedWeaponId||pc.eidolonInvestedHandwraps)&&!source)issues.push('Invalid linked investment selection');
 if(source&&count>=investmentLimit(pc))issues.push('Investment limit: linked eidolon source');
 if(source?.slot&&active.some(i=>i.usage===source.slot))issues.push('Conflicting worn slot: linked handwraps');
 const eidolonActive=!!source&&!issues.length;
 return {count:count+Number(eidolonActive),limit:investmentLimit(pc),eidolonActive,issues};
}
/** Shared count for structured inventory and older reviewed source selections. */
export function activeInvestmentCount(pc:CharacterSheet, inventory=pc.inventory??[]):number {
 const items=inventory.filter(i=>i.invested&&(i.carryState==='worn'||isAeonStone(i)&&i.carryState!=='dropped'));
 const represented=new Set(items.flatMap(i=>i.wornRuleSourceId?[i.wornRuleSourceId]:[]));
 const extra=activeWornItems(pc).active.filter(r=>r.invested&&!represented.has(r.id)).length;
 const linked=reviewedInvestmentUsage(pc).eidolonActive&&!items.some(i=>(pc.eidolonInvestedWeaponId&&i.linkedWeaponId===pc.eidolonInvestedWeaponId)||(pc.eidolonInvestedHandwraps&&norm(i.name)===norm(pc.eidolonInvestedHandwraps)));
 return items.length-investedSocketPairs(inventory).length+extra+Number(linked);
}
export function investmentBudgetUsed(pc:CharacterSheet, active=activeInvestmentCount(pc)):number {
 const recorded=pc.daily?.investmentsUsed;
 return Math.max(active,Number.isSafeInteger(recorded)&&recorded!>=0?recorded!:0);
}
export function recordInvestmentSpend(previous:CharacterSheet,next:CharacterSheet,spend:number,active=activeInvestmentCount(previous)):CharacterSheet {
 const used=investmentBudgetUsed(previous,active)+spend;
 if(spend>0&&used>investmentLimit(previous))return previous;
 if(used===0&&previous.daily?.investmentsUsed===undefined)return next;
 return {...next,daily:{...next.daily,investmentsUsed:used}};
}
export function setEidolonInvestment(pc:CharacterSheet,kind:'weapon'|'handwraps',id:string|undefined):CharacterSheet{
 const next={...pc,eidolonInvestedWeaponId:kind==='weapon'?id:undefined,eidolonInvestedHandwraps:kind==='handwraps'?id:undefined};
 if(!id)return recordInvestmentSpend(pc,next,0);
 if(!reviewedInvestmentUsage(next).eidolonActive)return pc;
 const changed=pc.eidolonInvestedWeaponId!==next.eidolonInvestedWeaponId||pc.eidolonInvestedHandwraps!==next.eidolonInvestedHandwraps;
 return recordInvestmentSpend(pc,next,Number(changed));
}
/** What the check supplies, in the names compiled worn rules use. Registered
 * combat actions and authored Recall Knowledge variants name the ordinary action. */
export function checkFacts(context:WornCheckContext){
 const slug=context.action?.replace(/^(?:basic|action|skill|activity|feat):/,'').replace(/^(recall-knowledge)-.+$/,'$1');
 const {traits,state,distanceFt}=context.target??{},lower=(t:string)=>t.trim().toLowerCase();
 return {options:[...(slug?['action:'+slug]:[]),...(context.hoodUp?[hoodFact]:[]),...(context.itemTraits??[]).map(t=>'item:trait:'+lower(t)),
  ...(context.visual?['item:trait:visual']:[]),...(context.auditory?['item:trait:auditory']:[]),
  ...(traits??[]).map(t=>'target:trait:'+lower(t)),...(typeof state==='string'?['target:condition:'+state]:[])],
  // An unknown distance is never within a published range.
  facts:{[targetDistanceFact]:typeof distanceFt==='number'&&Number.isFinite(distanceFt)&&distanceFt>=0?distanceFt:Number.MAX_SAFE_INTEGER}};
}
export function wornCandidates(items:readonly WornCatalogItem[],selector:Selector,context:WornCheckContext={}):NumericModifier[]{
 const {options,facts}=checkFacts(context);
 // A DC takes the statistic's constant bonuses and whatever is stated for the DC itself.
 return items.flatMap(item=>item.modifiers.filter(m=>m.selector===selector&&!(context.defense&&m.predicate)||context.defense===true&&m.selector===selector+'-dc')
  .filter(m=>wornMatches(m.predicate,options,facts)).map(m=>({source:item.id+'/rule:'+m.index,type:m.type,value:m.value})));
}
/** The worn item whose hood changes how its wearer comes across. */
export const hoodedItem=(items:readonly WornCatalogItem[])=>items.find(i=>i.modifiers.some(m=>JSON.stringify(m.predicate??null).includes('"'+hoodFact+'"')));
export const HOOD='worn-hood';
const hoodUp=(pc:WornOwner,active:readonly WornCatalogItem[])=>pc.keptUp?.[HOOD]==='on'&&!!hoodedItem(active);
/** The hooded item a combatant wears, up or down. */
export const wornHood=(actor:Pick<Combatant,'wornSkillState'>)=>actor.wornSkillState?.sharedOwner?undefined:hoodedItem((actor.wornSkillState?.sourceIds??[]).flatMap(id=>activeWornSource(id)??[]));
export const withHood=(actor:Combatant,up:boolean):Combatant=>{
 if(!actor.wornSkillState||!wornHood(actor))return actor;
 const {hoodUp:_,...state}=actor.wornSkillState;
 return {...actor,wornSkillState:{...state,...(up?{hoodUp:true as const}:{})}};
};
/** Out of combat, a staff counts while the character sheet shows it in hand. */
export const wieldedSheetItems=(inventory:readonly InventoryItemEntry[]|undefined):WieldedItem[]=>
 (inventory??[]).flatMap(i=>i.carryState==='held'&&staffEquipmentSource(i.equipmentSourceId)?wieldedItem(i.equipmentSourceId)??[]:[]);
export function resolveWornItemModifier(pc:WornOwner,selector:Selector,base:number,existing:readonly NumericModifier[]=[],context:WornCheckContext={}){
 if(pc.passiveItemBase!=='pathbuilder-skill-perception-v1')return {total:base,trace:[],issues:['Unknown item bonus provenance']};
 const {active,issues}=activeWornItems(pc);
 const candidates=wornCandidates([...active,...wieldedSheetItems(pc.inventory)],selector,{hoodUp:hoodUp(pc,active),...context});
 const stacked=stackModifiers([...existing,...candidates]);
 return {total:base+stacked.total,trace:stacked.trace,issues};
}
/** Read-only projection for combat and initiative. Never save these totals
 * as the character's base or apply to already projected characters. */
export function projectWornItemStatistics(pc:CharacterSheet):CharacterSheet{
 if(pc.passiveItemBase!=='pathbuilder-skill-perception-v1'||!activeWornItems(pc).active.length)return pc;
 // A fight counts the hood check by check, because it can be pulled down.
 const bare={...pc,keptUp:undefined};
 const skills=Object.fromEntries(Object.entries(pc.skills).map(([key,entry])=>[key,{...entry,modifier:resolveWornItemModifier(bare,key as SkillKey,entry.modifier).total}])) as CharacterSheet['skills'];
 return {...pc,skills,perception:resolveWornItemModifier(pc,'perception',pc.perception).total,passiveItemBase:undefined};
}
/** A hero made here records no provenance. When every total is exactly attribute
 * and proficiency, no item is in it, so worn items can be counted on top. */
export function withItemBase(pc:CharacterSheet):CharacterSheet{
 if(pc.passiveItemBase!==undefined||!Number.isSafeInteger(pc.level)||pc.level<1)return pc;
 const plain=ALL_SKILLS.every(s=>{const e=pc.skills?.[s.key];return !e||e.modifier===pc.attributes[s.ability]+(e.profRank?pc.level+e.profRank:0);});
 return plain&&[2,4,6,8].includes(pc.perception-pc.attributes.wis-pc.level)?{...pc,passiveItemBase:'pathbuilder-skill-perception-v1'}:pc;
}
/** What a hero already wore before such bonuses were counted. */
export function countWornItems(pc:CharacterSheet):CharacterSheet{
 if(pc.passiveItemBase!==undefined||!pc.inventory?.some(i=>i.carryState==='worn'&&wornItem(i.equipmentSourceId??'')))return pc;
 return pc.inventory.reduce((p,i)=>{const item=i.carryState==='worn'&&i.equipmentSourceId?wornItem(i.equipmentSourceId):undefined;return item&&(i.invested||!item.invested)?setWornItemRule(p,item.id,true,false):p;},pc);
}
export function setWornItemRule(sheet:CharacterSheet,sourceId:string,active:boolean,recordBudget=true):CharacterSheet{
 const pc=active?withItemBase(sheet):sheet;
 const item=ownedWornItemSources(pc).find(x=>x.id===sourceId);
 if(!item||pc.passiveItemBase!=='pathbuilder-skill-perception-v1')return pc;
 const previous=(pc.wornItemRules??[]).filter(x=>x.sourceId!==sourceId);
 if(!active){const next={...pc,wornItemRules:previous};return recordBudget?recordInvestmentSpend(pc,next,0):next;}
 const retained=previous.filter(x=>{const other=wornItem(x.sourceId);return other&&norm(other.name)!==norm(item.name)&&(item.usage==='worn'||other.usage!==item.usage);});
 if(item.invested&&retained.filter(x=>x.invested).length>=investmentLimit(pc))return pc;
 const next={...pc,wornItemRules:[...retained,{sourceId,invested:item.invested}]};
 if(reviewedInvestmentUsage(pc).eidolonActive&&!reviewedInvestmentUsage(next).eidolonActive)return pc;
 const newInvestment=item.invested&&!pc.wornItemRules?.some(r=>r.sourceId===sourceId&&r.invested);
 return recordBudget?recordInvestmentSpend(pc,next,Number(newInvestment)):next;
}

/** Store only verified active source IDs and the explicitly included rune
 * contribution. The encounter saves remain the unprojected sheet totals. */
export function projectWornSaveState(pc:CharacterSheet):WornSaveState|undefined{
 const resilient=explicitRuneTier(pc.armorResilient);
 if(pc.passiveSaveBase!=='pathbuilder-resilient-v1'||resilient===undefined||pc.passiveItemBase!=='pathbuilder-skill-perception-v1')return;
 return {resilient,sourceIds:activeWornItems(pc).active.filter(guardsWearer).map(i=>i.id)};
}


/** Independent authority comes from the actual campaign sheet before its
 * projected encounter statistics are calculated, never from the saved combat
 * source list. No physical item copy/charge identity is inferred. */
export function expectedWornSaveAcquisitions(party:readonly CharacterSheet[]):ReadonlyMap<string,WornSaveAcquisition>{
 const result=new Map<string,WornSaveAcquisition>();
 const counts=new Map<string,number>();
 const companionCounts=new Map<string,number>();
 for(const pc of party){counts.set(pc.id,(counts.get(pc.id)??0)+1);for(const comp of pc.companions??[])companionCounts.set(comp.id,(companionCounts.get(comp.id)??0)+1);}
 for(const pc of party){
  if(!pc.id||counts.get(pc.id)!==1)continue;
  const state=projectWornSaveState(pc);
  const actorId=`comb-pc-${pc.id}`;
  if(state)result.set(actorId,{actorId,characterId:pc.id,revision:wornRevision,
   resilient:state.resilient,sourceIds:[...state.sourceIds].sort()});
  for(const comp of pc.companions??[]){
   if(companionCounts.get(comp.id)!==1)continue;
   const tier=sharedEidolonResilient(pc,comp);
   if(tier===undefined)continue;
   const id=`comb-comp-${comp.id}`;
   result.set(id,{actorId:id,characterId:pc.id,companionId:comp.id,revision:wornRevision,resilient:tier,sourceIds:[]});
  }
 }
 return result;
}

/** Record the exact item subtotal included in the projected encounter stats.
 * Old or unknown imported bases must not declare this provenance. */
export function projectWornSkillState(pc:CharacterSheet):WornSkillState|undefined{
 if(pc.passiveItemBase!=='pathbuilder-skill-perception-v1')return;
 const active=activeWornItems(pc).active.filter(aidsWearer);
 const included:WornSkillState['included']={};
 for(const selector of [...Object.keys(pc.skills),'perception'] as Selector[]){
  included[selector]=stackModifiers(wornCandidates(active,selector)).total;
 }
 return {sourceIds:active.map(i=>i.id),included,revision:wornRevision,...(hoodUp(pc,active)?{hoodUp:true as const}:{})};
}

const sharedSkillSelectors:readonly Selector[]=[...ALL_SKILLS.map(k=>k.key),'perception'];
/** Shared invested skill bonuses are derived independently from the owner's
 * current inventory, not from the combatant or the owner's projected totals.
 * Only native preset statistics with a known unmodified base qualify. */
export function expectedSharedEidolonSkills(party:readonly CharacterSheet[]):ReadonlyMap<string,WornSkillState>{
 const result=new Map<string,WornSkillState>(),owners=new Map<string,number>(),companions=new Map<string,number>();
 for(const pc of party){owners.set(pc.id,(owners.get(pc.id)??0)+1);for(const c of pc.companions??[])companions.set(c.id,(companions.get(c.id)??0)+1);}
 for(const pc of party){
  if(!pc.id||owners.get(pc.id)!==1||pc.className.trim().toLowerCase()!=='summoner'||
    pc.passiveItemBase!=='pathbuilder-skill-perception-v1'||!Number.isSafeInteger(pc.level)||pc.level<1||pc.level>20)continue;
  const linked=(pc.companions??[]).filter(c=>c.kind==='eidolon');
  if(linked.length!==1)continue;
  const comp=linked[0],stats=eidolonBaseStatistics(comp,pc.level);
  if(!comp.id||companions.get(comp.id)!==1||!stats||comp.eidolonArmorBase?.version!=='native-eidolon-ac-v1')continue;
  if(comp.perception!==stats.perception)continue;
  const selectors=sharedSkillSelectors;
  const active=activeWornItems(pc).active.filter(i=>i.invested&&i.modifiers.some(m=>m.selector==='perception-dc'||selectors.includes(m.selector as typeof selectors[number])));
  if(!active.length)continue;
  const included:WornSkillState['included']={};
  for(const selector of selectors)included[selector]=stackModifiers(wornCandidates(active,selector)).total;
  result.set('comb-comp-'+comp.id,{sourceIds:active.map(i=>i.id).sort(),included,sharedOwner:{characterId:pc.id,companionId:comp.id,revision:wornRevision}});
 }
 return result;
}
/** Trusted projections are reconstructed from unmodified campaign sheets.
 * Keep projected totals in external authority only, not in the saved claim. */
export type EncounterWornSkillAuthority=WornSkillState&{
 ordinary?:{characterId:string; projected:Partial<Record<Selector,number>>}
};
export function expectedEncounterWornSkills(party:readonly CharacterSheet[]):ReadonlyMap<string,EncounterWornSkillAuthority>{
 const result=new Map<string,EncounterWornSkillAuthority>(expectedSharedEidolonSkills(party));
 const counts=new Map<string,number>();
 for(const pc of party)counts.set(pc.id,(counts.get(pc.id)??0)+1);
 for(const pc of party){
  if(!pc.id||counts.get(pc.id)!==1)continue;
  const state=projectWornSkillState(pc);
  if(!state)continue;
  const projected=projectWornItemStatistics(pc);
  const totals:Partial<Record<Selector,number>>={perception:projected.perception};
  for(const [key,entry] of Object.entries(projected.skills))totals[key as SkillKey]=entry.modifier;
  result.set('comb-pc-'+pc.id,{...state,ordinary:{characterId:pc.id,projected:totals}});
 }
 return result;
}
const equalNumbers=(a:unknown,b:Partial<Record<Selector,number>>)=>{
 if(!a||typeof a!=='object'||Array.isArray(a))return false;
 const record=a as Record<string,unknown>;
 const keys=Object.keys(b);
 return Object.keys(record).length===keys.length&&keys.every(k=>Number.isFinite(record[k])&&record[k]===b[k as Selector]);
};
export function ordinaryWornSkillIssue(actor:Combatant,expected?:ReadonlyMap<string,EncounterWornSkillAuthority>):string|undefined{
 const state=actor.wornSkillState, trusted=expected?.get(actor.id);
 if(trusted?.ordinary){
  if(actor.side!=='pc'||actor.masterCombatantId||actor.sourceCharacterId!==trusted.ordinary.characterId||
     actor.id!=='comb-pc-'+trusted.ordinary.characterId||!state||state.sharedOwner!==undefined||
     state.revision!==wornRevision||!Array.isArray(state.sourceIds)||
     JSON.stringify([...state.sourceIds].sort())!==JSON.stringify([...trusted.sourceIds].sort())||
     !equalNumbers(state.included,trusted.included))return 'Ordinary worn skill ownership differs from character sheet';
  if(!equalNumbers({...actor.skills,perception:actor.perception},trusted.ordinary.projected))
   return 'Ordinary worn skill projected statistics differ from character sheet';
  return;
 }
 if(state===undefined||state?.sharedOwner!==undefined||actor.companionKind==='eidolon')return;
 // A zero-source, zero-subtotal claim cannot introduce an item contribution.
 // Production supplies authority even for empty reviewed inventories.
 if(!state||!Array.isArray(state.sourceIds)||!state.included||typeof state.included!=='object'||
    Array.isArray(state.included)||state.sourceIds.length||Object.values(state.included).some(n=>n!==0))
  return 'Ordinary worn skill projection requires authoritative character sheet';
 if(expected)return 'Ordinary worn skill ownership differs from character sheet';
 if(state.revision!==wornRevision)return 'Invalid or stale ordinary worn skill revision';
}
type SkillOwner=Pick<Combatant,'wornSkillState'|'id'|'side'|'companionKind'|'masterCombatantId'>;
export function sharedEidolonSkillIssue(actor:SkillOwner,expected?:ReadonlyMap<string,WornSkillState>):string|undefined{
 const s=actor.wornSkillState,p=s?.sharedOwner;
 if(p===undefined)return actor.companionKind==='eidolon'&&s!==undefined?'Missing shared skill owner':undefined;
 if(!p||actor.side!=='pc'||actor.companionKind!=='eidolon'||typeof p.characterId!=='string'||!p.characterId||
    typeof p.companionId!=='string'||!p.companionId||actor.id!=='comb-comp-'+p.companionId||
    actor.masterCombatantId!=='comb-pc-'+p.characterId||p.revision!==wornRevision||!Array.isArray(s?.sourceIds)||
    new Set(s.sourceIds).size!==s.sourceIds.length||!s.included)return 'Invalid shared skill ownership';
 const items=s.sourceIds.map(id=>activeWornSource(id));
 if(items.some(i=>!i?.invested||!i.modifiers.length))return 'Invalid shared invested skill source';
 const selectors=sharedSkillSelectors;
 if(Object.keys(s.included).length!==selectors.length||selectors.some(k=>s.included[k]!==stackModifiers(wornCandidates(items as WornCatalogItem[],k)).total))return 'Invalid shared skill subtotal';
 if(expected){
  const t=expected.get(actor.id);
  if(!t?.sharedOwner||t.sharedOwner.characterId!==p.characterId||t.sharedOwner.companionId!==p.companionId||
     t.sharedOwner.revision!==p.revision||JSON.stringify([...t.sourceIds].sort())!==JSON.stringify([...s.sourceIds].sort())||
     selectors.some(k=>t.included[k]!==s.included[k]))return 'Shared skill ownership differs from character sheet';
 }
}
/** Rebuild the typed contributions only when the saved subtotal matches the
 * verified catalog. A stale or malformed checkpoint keeps its baked total. */
export function wornSkillModifiers(actor:Pick<Combatant,'wornSkillState'>&Partial<SkillOwner&Pick<Combatant,'battleForm'>>,selector:Selector,context:WornCheckContext={}){
 const state=actor.wornSkillState;
 if(!state||!Array.isArray(state.sourceIds)||!state.included)return;
 // A battle form's own modifier takes no item bonus.
 if(actor.battleForm?.skills.includes(selector))return;
 if((state.sharedOwner!==undefined||actor.companionKind==='eidolon')&&sharedEidolonSkillIssue(actor as SkillOwner))return;
 const included=state.included[selector];
 if(!Number.isSafeInteger(included))return;
 const items:WornCatalogItem[]=[];
 for(const id of new Set(state.sourceIds)){
  const item=activeWornSource(id);
  if(!item||!aidsWearer(item))return;
  items.push(item);
 }
 const candidates=wornCandidates(items,selector);
 if(stackModifiers(candidates).total!==included)return;
 const scoped=state.sharedOwner||actor.companionKind==='eidolon'?candidates:wornCandidates(items,selector,{hoodUp:state.hoodUp===true,...context});
 const {options,facts}=checkFacts(context),suppressSneakCover=context.defense===true&&items.some(i=>!!i.seesThroughCover&&wornMatches(i.seesThroughCover,options,facts));
 return {included:included!,candidates:scoped,suppressSneakCover};
}

/** Observer-specific defense contributions, excluding already included ambient bonuses. */
export function wornPerceptionDefense(actor:Combatant,action:'hide'|'sneak'){
 const ordinary=wornSkillModifiers(actor,'perception');
 const scoped=wornSkillModifiers(actor,'perception',{defense:true,action});
 return {candidates:(scoped?.candidates??[]).filter(m=>!ordinary?.candidates.some(x=>x.source===m.source)),suppressSneakCover:scoped?.suppressSneakCover===true};
}

/** Only exact, explicitly imported potency on a qualifying melee weapon.
 * The caller owns weapon readiness and the chosen attack mode. */
export function maneuverWeaponItemModifier(weapon:WeaponAttack|undefined,action:string):NumericModifier|undefined{
 if(!weapon||!['trip','shove','grapple','disarm'].includes(action))return;
 const trait=weapon.isRanged?(action==='trip'?'ranged-trip':undefined):action;
 if(!trait||!weapon.traits.some(t=>t.trim().toLowerCase().replace(/\s+/g,'-')===trait))return;
 const potency=explicitRuneTier(weapon.potency);
 if(!potency)return;
 return {source:'weapon:'+weapon.id+':potency',type:'item',value:potency};
}
