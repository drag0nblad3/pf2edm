import {memoizeText} from '../../textKeys';
import {isAeonStone,investedSocketPairs,resonantStone} from '../../aeonStoneSockets';
import type { CharacterSheet,Combatant,SkillKey,WornSaveState,WornSaveAcquisition,WornSkillState,WeaponAttack } from '../../../types/pf2e';
import { stackModifiers,type NumericModifier } from '../resolution/modifiers';
import raw from '../../../data/compendium/runtime-worn-item-rules.json';
import rawSaves from '../../../data/compendium/runtime-worn-save-rules.json';
import {EIDOLON_PRESETS} from '../../pf2eCompanions';
import {confirmedEidolonInvestment} from './eidolonInvestmentSource';
import {sharedEidolonResilient} from './eidolonEquipment';
import { explicitRuneTier } from './equipmentProvenance';
export type WornSkillSelector=SkillKey|'perception';
type Selector=WornSkillSelector;
type WornOwner=Pick<CharacterSheet,'equipment'|'wornItemRules'|'passiveItemBase'|'inventory'>;
export interface WornSaveModifier {index:number;variant?:string;selectors:string[];type:'item'|'status'|'circumstance';value:number;predicate:unknown[]}
export interface WornCheckTarget {traits?:readonly string[];state?:string;distanceFt?:number}
interface WornTargetScope {traits:readonly string[];states:readonly string[];maxDistanceFt:number}
export interface WornCheckContext {defense?:boolean;action?:string;auditory?:boolean;visual?:boolean;target?:WornCheckTarget;itemTraits?:readonly string[]}
function matchesWornTarget(scope:WornTargetScope|undefined,target:WornCheckTarget|undefined):boolean{
 if(!scope)return true;
 return !!target&&typeof target.distanceFt==='number'&&Number.isFinite(target.distanceFt)&&target.distanceFt>=0&&target.distanceFt<=scope.maxDistanceFt&&
  typeof target.state==='string'&&scope.states.includes(target.state)&&scope.traits.every(t=>target.traits?.some(v=>v.trim().toLowerCase()===t));
}
interface WornCheckModifier {defense?:boolean;suppressSneakCover?:boolean;index:number;selector:string;value:number;type?:'item'|'status'|'circumstance';actions?:string[];auditory?:boolean;visual?:boolean;target?:WornTargetScope;targetTraitsAny?:string[];itemTraits?:string[]}
interface WornCatalogItem {id:string;name:string;usage:string;invested:boolean;publication:string;file:string;modifiers:WornCheckModifier[];saveModifiers?:WornSaveModifier[];unhandled:number}
const norm=memoizeText(name=>name.trim().toLowerCase().replace(/[’‘]/g,"'").replace(/\s*\(×\d+\)$/,'').replace(/\s+/g,' '));
const catalogById=new Map<string,WornCatalogItem>(raw.records.map(item=>[item.id,{...item,modifiers:item.modifiers as WornCheckModifier[]}]));
for(const item of rawSaves.records){
 const old=catalogById.get(item.id);
 if(old&&(old.name!==item.name||old.usage!==item.usage||old.invested!==item.invested))throw Error('Worn catalogs disagree: '+item.id);
 catalogById.set(item.id,{...item,modifiers:old?.modifiers??[],saveModifiers:item.saveModifiers as WornSaveModifier[],unhandled:Math.max(old?.unhandled??0,item.unhandled)});
}
const catalog=[...catalogById.values()].sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
// Resonance is a conditional contribution, never a separately investable source.
const resonanceSkills:Record<string,Selector>={'equipment:V5kv7e1r2qV2k3lf':'deception','equipment:WvZkoHotuLzcoxrL':'diplomacy'};
for(const [id,selector] of Object.entries(resonanceSkills))catalogById.set(id+':resonance',{id:id+':resonance',name:'Aeon stone resonance',usage:'worn',invested:false,publication:'The Dead God\'s Hand',file:'',modifiers:[{index:0,selector,value:1,type:'item'}],unhandled:0});
export const ownedWornItemSources=(pc:WornOwner)=>{
 const names=new Set(pc.equipment.map(norm));
 return catalog.filter(x=>names.has(norm(x.name)));
};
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
   if(item.invested&&invested>=10){issues.push('Investment limit: '+item.name);continue;}
   usedNames.add(name);slots.add(item.usage);if(item.invested)invested++;
   active.push(item);
 }
 const stone=resonantStone(pc.inventory??[]),resonance=stone&&catalogById.get(stone.equipmentSourceId+':resonance');
 if(resonance)active.push(resonance);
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
 if(source&&count>=10)issues.push('Investment limit: linked eidolon source');
 if(source?.slot&&active.some(i=>i.usage===source.slot))issues.push('Conflicting worn slot: linked handwraps');
 const eidolonActive=!!source&&!issues.length;
 return {count:count+Number(eidolonActive),limit:10,eidolonActive,issues};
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
 if(spend>0&&used>10)return previous;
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
function wornCandidates(items:readonly WornCatalogItem[],selector:Selector,context:WornCheckContext={}):NumericModifier[]{
 // Registered combat actions use namespaced IDs; the published item predicates
 // name the ordinary action. Translate only the known equivalent check scopes.
 const aliases:Readonly<Record<string,string>>={'basic:feint':'feint','basic:create-a-diversion':'create-a-diversion','feat:bon-mot':'bon-mot'};
 const action=context.action?(aliases[context.action]??context.action):undefined;
 return items.flatMap(item=>item.modifiers.filter(m=>m.selector===selector&&(!m.defense||context.defense===true)&&(!context.defense||m.defense===true||!m.actions&&!m.auditory&&!m.visual&&!m.target&&!m.targetTraitsAny&&!m.itemTraits)&&(!m.actions||!!action&&m.actions.includes(action))&&(!m.auditory||context.auditory===true)&&(!m.visual||context.visual===true)&&matchesWornTarget(m.target,context.target)&&(!m.targetTraitsAny||m.targetTraitsAny.some(t=>context.target?.traits?.some(v=>v.trim().toLowerCase()===t)))&&(!m.itemTraits||m.itemTraits.every(t=>context.itemTraits?.includes(t)))).map(m=>({source:item.id+'/rule:'+m.index,type:m.type??'item',value:m.value})));
}
export function resolveWornItemModifier(pc:WornOwner,selector:Selector,base:number,existing:readonly NumericModifier[]=[],context:WornCheckContext={}){
 if(pc.passiveItemBase!=='pathbuilder-skill-perception-v1')return {total:base,trace:[],issues:['Unknown item bonus provenance']};
 const {active,issues}=activeWornItems(pc);
 const candidates=wornCandidates(active,selector,context);
 const stacked=stackModifiers([...existing,...candidates]);
 return {total:base+stacked.total,trace:stacked.trace,issues};
}
/** Read-only projection for combat and initiative. Never save these totals
 * as the character's base or apply to already projected characters. */
export function projectWornItemStatistics(pc:CharacterSheet):CharacterSheet{
 if(pc.passiveItemBase!=='pathbuilder-skill-perception-v1'||!activeWornItems(pc).active.length)return pc;
 const skills=Object.fromEntries(Object.entries(pc.skills).map(([key,entry])=>[key,{...entry,modifier:resolveWornItemModifier(pc,key as SkillKey,entry.modifier).total}])) as CharacterSheet['skills'];
 return {...pc,skills,perception:resolveWornItemModifier(pc,'perception',pc.perception).total,passiveItemBase:undefined};
}
export function setWornItemRule(pc:CharacterSheet,sourceId:string,active:boolean,recordBudget=true):CharacterSheet{
 const item=ownedWornItemSources(pc).find(x=>x.id===sourceId);
 if(!item||pc.passiveItemBase!=='pathbuilder-skill-perception-v1')return pc;
 const previous=(pc.wornItemRules??[]).filter(x=>x.sourceId!==sourceId);
 if(!active){const next={...pc,wornItemRules:previous};return recordBudget?recordInvestmentSpend(pc,next,0):next;}
 const catalogById=new Map(catalog.map(x=>[x.id,x]));
 const retained=previous.filter(x=>{const other=catalogById.get(x.sourceId);return other&&norm(other.name)!==norm(item.name)&&(item.usage==='worn'||other.usage!==item.usage);});
 if(item.invested&&retained.filter(x=>x.invested).length>=10)return pc;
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
 return {resilient,sourceIds:activeWornItems(pc).active.filter(i=>i.saveModifiers?.length).map(i=>i.id)};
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
  if(state)result.set(actorId,{actorId,characterId:pc.id,revision:rawSaves.revision,
   resilient:state.resilient,sourceIds:[...state.sourceIds].sort()});
  for(const comp of pc.companions??[]){
   if(companionCounts.get(comp.id)!==1)continue;
   const tier=sharedEidolonResilient(pc,comp);
   if(tier===undefined)continue;
   const id=`comb-comp-${comp.id}`;
   result.set(id,{actorId:id,characterId:pc.id,companionId:comp.id,revision:rawSaves.revision,resilient:tier,sourceIds:[]});
  }
 }
 return result;
}

/** Record the exact item subtotal included in the projected encounter stats.
 * Old or unknown imported bases must not declare this provenance. */
export function projectWornSkillState(pc:CharacterSheet):WornSkillState|undefined{
 if(pc.passiveItemBase!=='pathbuilder-skill-perception-v1')return;
 const active=activeWornItems(pc).active.filter(i=>i.modifiers.length);
 const included:WornSkillState['included']={};
 for(const selector of [...Object.keys(pc.skills),'perception'] as Selector[]){
  included[selector]=stackModifiers(wornCandidates(active,selector)).total;
 }
 return {sourceIds:active.map(i=>i.id),included,revision:raw.revision};
}

/** Shared invested skill bonuses are derived independently from the owner's
 * current inventory, not from the combatant or the owner's projected totals.
 * Only the four native preset statistics with known unmodified bases qualify. */
export function expectedSharedEidolonSkills(party:readonly CharacterSheet[]):ReadonlyMap<string,WornSkillState>{
 const result=new Map<string,WornSkillState>(),owners=new Map<string,number>(),companions=new Map<string,number>();
 for(const pc of party){owners.set(pc.id,(owners.get(pc.id)??0)+1);for(const c of pc.companions??[])companions.set(c.id,(companions.get(c.id)??0)+1);}
 for(const pc of party){
  if(!pc.id||owners.get(pc.id)!==1||pc.className.trim().toLowerCase()!=='summoner'||
    pc.passiveItemBase!=='pathbuilder-skill-perception-v1'||!Number.isSafeInteger(pc.level)||pc.level<1||pc.level>20)continue;
  const linked=(pc.companions??[]).filter(c=>c.kind==='eidolon');
  if(linked.length!==1)continue;
  const comp=linked[0],preset=EIDOLON_PRESETS.find(p=>p.subtype===comp.subtype);
  if(!comp.id||companions.get(comp.id)!==1||!preset||comp.eidolonArmorBase?.version!=='native-eidolon-ac-v1')continue;
  const def=pc.level+(pc.level>=11?4:2);
  if(comp.perception!==preset.wisMod+pc.level+(pc.level>=3?4:2)||comp.skills.athletics!==preset.strMod+def||
    comp.skills.acrobatics!==preset.dexMod+def||comp.skills.intimidation!==2+def)continue;
  const selectors=['perception','athletics','acrobatics','intimidation'] as const;
  const active=activeWornItems(pc).active.filter(i=>i.invested&&i.modifiers.some(m=>selectors.includes(m.selector as typeof selectors[number])));
  if(!active.length)continue;
  const included:WornSkillState['included']={};
  for(const selector of selectors)included[selector]=stackModifiers(wornCandidates(active,selector)).total;
  result.set('comb-comp-'+comp.id,{sourceIds:active.map(i=>i.id).sort(),included,sharedOwner:{characterId:pc.id,companionId:comp.id,revision:raw.revision}});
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
     state.revision!==raw.revision||!Array.isArray(state.sourceIds)||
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
 if(state.revision!==raw.revision)return 'Invalid or stale ordinary worn skill revision';
}
type SkillOwner=Pick<Combatant,'wornSkillState'|'id'|'side'|'companionKind'|'masterCombatantId'>;
export function sharedEidolonSkillIssue(actor:SkillOwner,expected?:ReadonlyMap<string,WornSkillState>):string|undefined{
 const s=actor.wornSkillState,p=s?.sharedOwner;
 if(p===undefined)return actor.companionKind==='eidolon'&&s!==undefined?'Missing shared skill owner':undefined;
 if(!p||actor.side!=='pc'||actor.companionKind!=='eidolon'||typeof p.characterId!=='string'||!p.characterId||
    typeof p.companionId!=='string'||!p.companionId||actor.id!=='comb-comp-'+p.companionId||
    actor.masterCombatantId!=='comb-pc-'+p.characterId||p.revision!==raw.revision||!Array.isArray(s?.sourceIds)||
    new Set(s.sourceIds).size!==s.sourceIds.length||!s.included)return 'Invalid shared skill ownership';
 const items=s.sourceIds.map(id=>catalogById.get(id));
 if(items.some(i=>!i?.invested||!i.modifiers.length))return 'Invalid shared invested skill source';
 const selectors=['perception','athletics','acrobatics','intimidation'] as const;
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
export function wornSkillModifiers(actor:Pick<Combatant,'wornSkillState'>&Partial<SkillOwner>,selector:Selector,context:WornCheckContext={}){
 const state=actor.wornSkillState;
 if(!state||!Array.isArray(state.sourceIds)||!state.included)return;
 if((state.sharedOwner!==undefined||actor.companionKind==='eidolon')&&sharedEidolonSkillIssue(actor as SkillOwner))return;
 const included=state.included[selector];
 if(!Number.isSafeInteger(included))return;
 const items:WornCatalogItem[]=[];
 for(const id of new Set(state.sourceIds)){
  const item=catalogById.get(id);
  if(!item?.modifiers.length)return;
  items.push(item);
 }
 const candidates=wornCandidates(items,selector);
 if(stackModifiers(candidates).total!==included)return;
 const scoped=state.sharedOwner||actor.companionKind==='eidolon'?candidates:wornCandidates(items,selector,context);
 const suppressSneakCover=context.defense===true&&context.action==='sneak'&&scoped.some(c=>items.some(i=>i.modifiers.some(m=>m.suppressSneakCover===true&&c.source===i.id+'/rule:'+m.index)));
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
