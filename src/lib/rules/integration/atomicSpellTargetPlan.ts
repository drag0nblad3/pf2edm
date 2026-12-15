import type {Combatant,CombatEncounterData,GridTile,SpellEntry} from '../../../types/pf2e';
import {getAreaCoverBonus} from '../../combatEngine';
import {primitiveAreaEnemiesOnly} from '../../compendium/primitiveSpellDisplay';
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
export function planAtomicSaveTargets(state:readonly Combatant[],casterId:string,spell:SpellEntry,choice:SaveTargetChoice,encounter:CombatEncounterData,tileMap:Map<string,GridTile>,selection?:ReviewedAreaRecipientSelection):Result{
 if(new Set(state.map(c=>c.id)).size!==state.length)return fail('Duplicate actor identity');
 const caster=state.find(c=>c.id===casterId);
 if(!caster||caster.defeated)return fail('Missing or defeated caster');
 if(!spell.saveType||spell.isSpellAttack||spell.manualOnly)return fail('Unsupported saving-throw spell');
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
   const enemiesOnly=primitiveAreaEnemiesOnly(spell);
   const candidates=spellAreaTargets(area,state,caster.id).filter(t=>!enemiesOnly||(t.side==='enemy')!==(caster.side==='enemy'));
   if((choice.selectedIds!==undefined)!==(selection!==undefined))return fail('Area subset requires reviewed selection authority and explicit IDs');
   const selected=selectRecipientGroup(candidates,choice.selectedIds??candidates.map(t=>t.id),selection??{min:0,max:128});
   if(!selected.ok)return fail(selected.reason);
   const targets=selected.targets.map(t=>({id:t.id,coverBonus:spell.saveType==='reflex'?getAreaCoverBonus(t,area.origin.x,area.origin.y,tileMap):0}));
   return {ok:true,plan:{area,targets}};
 }
 if(selection||choice.kind!=='direct'||!Array.isArray(choice.targetIds))return fail('Invalid target selection');
 if(spell.targetType==='multiEnemy'){
   if(!spellTargetCount(spell))return fail('Explicit multi-target count unavailable');
   const result=resolveSpellTargetSelection(caster,spell,choice.targetIds,state,spell.rangeFt,encounter,tileMap);
   return result.ok?{ok:true,plan:{targets:result.targets.map(t=>({id:t.id,coverBonus:0}))}}:fail(result.reason);
 }
 if(spell.targetType!=='singleEnemy'||choice.targetIds.length!==1)return fail('Single hostile target required');
 const target=state.find(c=>c.id===choice.targetIds[0]);
 if(!target||target.mergedFamiliar||target.defeated||target.id===caster.id||(target.side==='enemy')===(caster.side==='enemy'))return fail('Invalid hostile target');
 const result=validateSpellPoint(caster,target,spell.rangeFt,encounter,tileMap);
 return result.ok?{ok:true,plan:{targets:[{id:target.id,coverBonus:0}]}}:fail(result.reason);
}
