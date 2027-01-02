import {warpedCaster,type WarpPoint} from './warpSpace';
import {CHARMED_ISSUE,charmedBy} from '../combat/charmed';
import {spellReachFt} from '../combat/distortionLens';
import type {Combatant,CombatEncounterData,GridTile,SpellEntry} from '../../../types/pf2e';
import {getAreaCoverBonus} from '../../combatEngine';
import {nearestFirst} from '../combat/gridGeometry';
import {isAirborne} from '../combat/groundContact';
import {isLiving} from '../../spellEffects';
import {primitiveAreaLimits} from '../../compendium/primitiveSpellDisplay';
import {resolveSpellArea,spellAreaShape,spellAreaTargets,validateSpellPoint,type SpellArea} from './spellTargeting';
import {resolveSpellTargetSelection,spellTargetCount,validateSpellTargetCount} from './spellTargetSelection';
import {selectRecipientGroup} from '../core/recipientGroups';

export type SaveTargetChoice={kind:'direct';targetIds:readonly string[]}|{kind:'area';aim?:{x:number;y:number};selectedIds?:readonly string[]};
export interface SaveTargetPlan {targets:{id:string;coverBonus:number}[];area?:SpellArea}
type Result={ok:true;plan:SaveTargetPlan}|{ok:false;reason:string};
const fail=(reason:string):Result=>({ok:false,reason});

/** Transaction input expresses a selection, not an asserted target list
 * for an area. Resolve every affected creature from the same state that
 * will pay the cost. This is geometry preflight, not a rule-automation grant. */
/** Selection inside an area requires independently reviewed source authority,
 * not a caller-supplied target list. Default remains all affected creatures. */
export interface ReviewedAreaRecipientSelection {readonly min:number;readonly max:number}
export function planAtomicSaveTargets(state:readonly Combatant[],casterId:string,spell:SpellEntry,choice:SaveTargetChoice,encounter:CombatEncounterData,tileMap:Map<string,GridTile>,selection?:ReviewedAreaRecipientSelection,/** Where the spell comes from instead of the caster's space. */origin?:WarpPoint):Result{
 if(new Set(state.map(c=>c.id)).size!==state.length)return fail('Duplicate actor identity');
 const standing=state.find(c=>c.id===casterId),caster=standing&&warpedCaster(standing,origin,tileMap);
 if(!caster||caster.defeated)return fail('Missing or defeated caster');
 if(!spell.saveType&&!(choice.kind==='area'&&primitiveAreaLimits(spell).automatic)||spell.isSpellAttack||spell.manualOnly)return fail('Unsupported saving-throw spell');
 const countIssue=validateSpellTargetCount(spell);
 if(countIssue)return fail(countIssue);
 if(!Number.isFinite(spell.rangeFt)||spell.rangeFt<0)return fail('Invalid spell range');
 if(choice.kind==='area'){
   const shape=spellAreaShape(spell);
   if(!shape)return fail('Spell has no area');
   if(shape==='emanation'&&choice.aim!==undefined)return fail('Emanation does not accept an aim');
   // Do not infer missing dimensions. These are reviewed transaction inputs,
   // not the legacy display fallback for unsupported compendium entries.
   if(shape==='burst'&&!(typeof spell.areaRadiusFt==='number'&&Number.isFinite(spell.areaRadiusFt)&&spell.areaRadiusFt>0))return fail('Burst size unavailable');
   const range=shape==='burst'?spell.rangeFt:spell.areaRadiusFt??spell.rangeFt;
   if(!Number.isFinite(range)||range<=0)return fail('Invalid area range');
   const area=resolveSpellArea(spell,caster,choice.aim,range,encounter,tileMap);
   if(!area)return fail('Invalid area geometry');
   const {enemiesOnly,groundedOnly,livingOnly,drawsIn,sparesTrait}=primitiveAreaLimits(spell);
   const candidates=spellAreaTargets(area,state,caster.id).filter(t=>(!enemiesOnly||(t.side==='enemy')!==(caster.side==='enemy'))&&(!groundedOnly||!isAirborne(t))&&(!livingOnly||isLiving(t))&&(!sparesTrait||!t.traits?.some(k=>k.toLowerCase()===sparesTrait)));
   if((choice.selectedIds!==undefined)!==(selection!==undefined))return fail('Area subset requires reviewed selection authority and explicit IDs');
   const selected=selectRecipientGroup(candidates,choice.selectedIds??candidates.map(t=>t.id),selection??{min:0,max:128});
   if(!selected.ok)return fail(selected.reason);
   if(selected.targets.some(t=>charmedBy(caster,t.id)))return fail(CHARMED_ISSUE);
   const targets=(drawsIn&&choice.aim?nearestFirst(selected.targets,choice.aim,t=>t):selected.targets).map(t=>({id:t.id,coverBonus:spell.saveType==='reflex'?getAreaCoverBonus(t,area.origin.x,area.origin.y,tileMap):0}));
   return {ok:true,plan:{area,targets}};
 }
 if(selection||choice.kind!=='direct'||!Array.isArray(choice.targetIds))return fail('Invalid target selection');
 if(choice.targetIds.some(id=>charmedBy(caster,id)))return fail(CHARMED_ISSUE);
 if(spell.targetType==='multiEnemy'){
   if(!spellTargetCount(spell))return fail('Explicit multi-target count unavailable');
   const result=resolveSpellTargetSelection(caster,spell,choice.targetIds,state,spell.rangeFt,encounter,tileMap);
   return result.ok?{ok:true,plan:{targets:result.targets.map(t=>({id:t.id,coverBonus:0}))}}:fail(result.reason);
 }
 if(spell.targetType!=='singleEnemy'||choice.targetIds.length!==1)return fail('Single hostile target required');
 const target=state.find(c=>c.id===choice.targetIds[0]);
 if(!target||target.mergedFamiliar||target.defeated||target.id===caster.id||(target.side==='enemy')===(caster.side==='enemy'))return fail('Invalid hostile target');
 const result=validateSpellPoint(caster,target,spellReachFt(state,caster,target,spell,spell.rangeFt),encounter,tileMap);
 return result.ok?{ok:true,plan:{targets:[{id:target.id,coverBonus:0}]}}:fail(result.reason);
}

/** Source-owned independently aimed groups. Each area's shape, range,
 * eligible recipients and subset policy are resolved by the ordinary area
 * planner. Overlap is explicitly allowed or rejected, never silently merged.
 * The root roster is unique; each group retains its own cover and cells. */
export interface ReviewedSaveAreaGroup {
 readonly key:string;
 readonly spell:SpellEntry;
 readonly selection?:ReviewedAreaRecipientSelection;
}
export interface SaveAreaGroupChoice {
 readonly key:string;
 readonly aim?:{x:number;y:number};
 readonly selectedIds?:readonly string[];
}
export function planAtomicSaveAreaGroups(state:readonly Combatant[],casterId:string,groups:readonly ReviewedSaveAreaGroup[],choices:readonly SaveAreaGroupChoice[],overlap:'allow'|'disjoint',encounter:CombatEncounterData,tileMap:Map<string,GridTile>){
 if(!groups.length||groups.length>32||groups.length!==choices.length||!['allow','disjoint'].includes(overlap)||new Set(groups.map(g=>g.key)).size!==groups.length||groups.some(g=>!/^[a-z][a-z0-9-]{0,63}$/.test(g.key))||new Set(choices.map(c=>c.key)).size!==choices.length)return {ok:false as const,reason:'Invalid area group declarations or choices'};
 const seen=new Set<string>(),seenCells=new Set<string>(),plans:{key:string;area:SpellArea;targets:SaveTargetPlan['targets']}[]=[];
 for(const group of groups){
  const choice=choices.find(c=>c.key===group.key);
  if(!choice)return {ok:false as const,reason:'Missing area group choice'};
  const result=planAtomicSaveTargets(state,casterId,group.spell,{kind:'area',aim:choice.aim,selectedIds:choice.selectedIds},encounter,tileMap,group.selection);
  if(!result.ok)return result;
  if(!result.plan.area)return {ok:false as const,reason:'Missing area geometry'};
  if(overlap==='disjoint'&&([...result.plan.area.cells].some(cell=>seenCells.has(cell))||result.plan.targets.some(t=>seen.has(t.id))))return {ok:false as const,reason:'Area placements or recipients overlap'};
  result.plan.area.cells.forEach(cell=>seenCells.add(cell));
  result.plan.targets.forEach(t=>seen.add(t.id));
  plans.push({key:group.key,area:result.plan.area,targets:result.plan.targets});
 }
 if(seen.size>128)return {ok:false as const,reason:'Too many root recipients'};
 return {ok:true as const,targetIds:[...seen],recipientGroups:Object.fromEntries(plans.map(p=>[p.key,p.targets.map(t=>t.id)])),plans};
}

/** A pinned reviewed source row may declare separately aimed copies of its
 * canonical area. Initial native settlement admits disjoint groups only:
 * overlapping damage needs its own simultaneous/repeated-hit semantics. */
export interface ReviewedMultiAreaLayout {
 readonly keys:readonly string[];
 readonly overlap:'disjoint';
 readonly minimum?:number;
}
export function parseReviewedMultiAreaLayout(value:unknown):ReviewedMultiAreaLayout|undefined{
 if(!value||typeof value!=='object'||Array.isArray(value))return;
 const v=value as Record<string,unknown>;
 if(Object.keys(v).some(k=>!['keys','overlap','minimum'].includes(k))||v.overlap!=='disjoint'||!Array.isArray(v.keys)||v.keys.length<2||v.keys.length>8||v.minimum!==undefined&&(!Number.isSafeInteger(v.minimum)||Number(v.minimum)<1||Number(v.minimum)>v.keys.length)||
  !v.keys.every(k=>typeof k==='string'&&/^[a-z][a-z0-9-]{0,63}$/.test(k))||new Set(v.keys).size!==v.keys.length)return;
 return {keys:[...v.keys] as string[],overlap:'disjoint',...(v.minimum!==undefined?{minimum:Number(v.minimum)}:{})};
}
export function planReviewedMultiAreaCast(state:readonly Combatant[],casterId:string,spell:SpellEntry,layout:ReviewedMultiAreaLayout,aims:readonly {x:number;y:number}[],encounter:CombatEncounterData,tileMap:Map<string,GridTile>,partial=false){
 const shape=spellAreaShape(spell);
 if(!parseReviewedMultiAreaLayout(layout)||!shape||shape==='emanation'||!Array.isArray(aims)||!aims.length||aims.length>layout.keys.length||!partial&&aims.length<(layout.minimum??layout.keys.length)||
    aims.some(a=>!a||typeof a!=='object'||Object.keys(a).length!==2||!Number.isSafeInteger(a.x)||!Number.isSafeInteger(a.y)))return {ok:false as const,reason:'Invalid reviewed area placements'};
 const keys=layout.keys.slice(0,aims.length);
 return planAtomicSaveAreaGroups(state,casterId,keys.map(key=>({key,spell})),keys.map((key,i)=>({key,aim:aims[i]})),layout.overlap,encounter,tileMap);
}
