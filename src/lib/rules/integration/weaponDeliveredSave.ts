import type {Combatant,WeaponAttack} from '../../../types/pf2e';
import type {ActionRequest} from '../core/contracts';
import type {StrikeGeometry} from './atomicStrike';
import {lookupCreature,ownedEnemyPlacement} from '../../bestiary';
import {isDniMonsterAbility} from '../../monsterSpells';
import {publishedEnemyMagicalRangedStrike} from './lowLevelMonsterPassives';
import {isEnemySaveSpell,type SaveAbility} from './reviewedSaveAbilityDefinition';

const profiles=[{root:'pathfinder-npc-core:SK7BA4K7ALWtfNBe',revision:'7d3884d3ef447afbb4434ec4d0802cceaa615ac7',name:'Spellbound Strike',actions:3,weaponId:'eG1I4q5ccO1NpjXb',attacks:2,text:"Requirements The watchmage is wielding the weapon chosen with Eldritch Arms\nEffect The watchmage Casts a Spell that takes 1 or 2 actions to cast, imbuing that spell into the weapon. The watchmage Strikes with the required weapon. This counts as two attacks for the watchmage's multiple attack penalty. On a hit, the target is also affected by the spell, though the target gets any normal defenses allowed by the spell.\n\nIf the spell is targeted, it targets the creature that was hit and no one else. If the spell is an area, the target must be in the area. A burst is centered on a corner of the target's square if the target is Medium or smaller, or the corner of a square closest to the creature's center if it's Large or larger. A cone or line emits from a square of the watchmage's choice adjacent to the target."}] as const;
export function ownedWeaponDelivery(a:Combatant,g:StrikeGeometry){
 const placed=ownedEnemyPlacement(a,g.encounter),row=profiles.find(p=>p.root===placed?.compendiumId);
 if(!row||a.monsterSaveRoot?.parentId!==row.root||a.monsterSaveRoot.revision!==row.revision||a.monsterSaveRoot.actorId!==a.id||a.monsterSaveRoot.placementId!==placed?.id)return;
 const abilities=a.abilities?.filter(v=>v.name===row.name);
 if(abilities?.length!==1||abilities[0].actions!==row.actions||abilities[0].description!=='Published rule (manual unless separately automated): '+row.text||isDniMonsterAbility(row.root,abilities[0])||lookupCreature(row.root)?.abilities.filter(v=>v.name===row.name&&v.actions===row.actions&&v.text===row.text).length!==1)return;
 const weapon=a.weapons.find(w=>w.id===row.weaponId&&publishedEnemyMagicalRangedStrike(a,w));
 return weapon?{name:row.name,weaponId:weapon.id,actions:row.actions,attacks:row.attacks}:undefined;
}
/** Lower the source's ordinary single-target save spell case only. Area and
 * spell-attack delivery require separate target/defense contracts. */
export function bindWeaponDeliveredSave(a:Combatant,d:SaveAbility,r:ActionRequest,g:StrikeGeometry){
 if(!isEnemySaveSpell(d)||d.target.kind!=='single-hostile'||d.nativeAbility.spell.isSpellAttack||d.actions<1||d.actions>2||r.targetIds.length!==1||Object.keys(r.choices??{}).length!==1)return;
 const owner=ownedWeaponDelivery(a,g);
 return owner&&r.choices?.deliveryWeaponId===owner.weaponId?owner:undefined;
}
export const requestedWeaponDelivery=(r:ActionRequest)=>r.choices?.deliveryWeaponId!==undefined;
export function weaponDeliveredSaveRequest(r:ActionRequest,weaponId:WeaponAttack['id']):ActionRequest{
 return {...r,choices:{deliveryWeaponId:weaponId}};
}

// Player weapon-delivered casts use the same resource ledger and save-effect
// transaction as ordinary spells. A placement is an explicit map choice,
// bound to the attacked creature rather than to a general cast range.
import type {SpellEntry,DamageComponent} from '../../../types/pf2e';
import type {Json,StateChange,RandomSource} from '../core/contracts';
import {ownsPublishedFeat} from '../imports/ownedRuleAdmission';
import {planCastResources,type CastSelection} from './spellCastResources';
import {planSpellCastDebit} from './spellCastDebit';
import {spellCastingIssue,spellEffectImmunity} from './spellDisruption';
import {spellAreaShape,resolveSpellArea,spellAreaTargets} from './spellTargeting';
import {creatureDistanceFt,getTileElevationFt,occupiedSquareKeys,footprintWidth} from '../combat/gridGeometry';
import {getAreaCoverBonus} from '../combat/armorClass';
import {reviewedAtomicDirectSaveSource} from '../../pf2eRulesCompendium';
import {validateSpellSaveOutcomes} from './spellSaveOutcomes';
import {recipientCapabilityIssue} from './atomicSpellSaveRecipients';
import {deliveredSaveEffects,applyDeliveredSaveEffect,type DeliveredSavePlan} from './atomicSpellSave';
import type {SaveTargetPlan} from './atomicSpellTargetPlan';
import type {CastOption} from '../../spellcasting';
import {primitiveCastChoices,requiresPrimitiveCastChoice} from '../../compendium/primitiveSpellDisplay';
export const SPELL_SWIPE='feats:Fs88vjez9px2mmrC',EXPANSIVE_SPELLSTRIKE='feats:84n92oBsRVCxjifM';
export const DELIVERY_DEBIT='strike.delivered-spell-debit',DELIVERY_SAVE='strike.delivered-spell-save';
export const ownsSpellSwipe=(a:Combatant)=>a.className?.toLowerCase()==='magus'&&a.level>=8&&ownsPublishedFeat(a,SPELL_SWIPE,['Class']);
export const ownsExpansiveSpellstrike=(a:Combatant)=>a.className?.toLowerCase()==='magus'&&a.level>=2&&ownsPublishedFeat(a,EXPANSIVE_SPELLSTRIKE,['Class']);
const formula=(x:unknown)=>typeof x==='string'&&/^\d{1,2}d(?:4|6|8|10|12)$/.test(x);
export function deliverySpellEligible(option:CastOption,a:Combatant,mode:'swipe'|'expanded'):boolean{
 const s=option.spell;
 if(!option.usable||s.manualOnly||!s.publishedSpellSourceId||s.actions!==1&&s.actions!==2||!['prepared','spontaneous','focus','cantrip'].includes(option.kind))return false;
 if(mode==='swipe'&&!ownsSpellSwipe(a)||mode==='expanded'&&!ownsExpansiveSpellstrike(a))return false;
 if(s.isSpellAttack)return mode==='swipe'&&s.targetType==='singleEnemy'&&formula(s.damageFormula)&&!!s.damageType&&(!s.persistentDamage||formula(s.persistentDamage.formula));
 const shape=spellAreaShape(s);
 return !!s.saveType&&!!reviewedAtomicDirectSaveSource(s,a.level)&&!validateSpellSaveOutcomes(s,a.level)&&
  (mode==='expanded'?['burst','cone','line'].includes(shape??''):!!shape||['singleEnemy','multiEnemy'].includes(s.targetType??''));
}
export function deliveredCast(a:Combatant,selection:CastSelection,mode:'swipe'|'expanded'){
 if(a.spellstrikeSpent||selection.programChoice!==undefined||selection.warpFrom!==undefined)return;
 const p=planCastResources(a,selection);
 if(!p.ok||!deliverySpellEligible({...p.option,spell:p.spell},a,mode)||spellCastingIssue(a,p.spell))return;
 const programChoice=requiresPrimitiveCastChoice(p.spell)?primitiveCastChoices(p.spell,a.level)?.find(c=>c.key==='melee')?.key:undefined;
 if(requiresPrimitiveCastChoice(p.spell)&&!programChoice)return;
 return {spell:p.spell,casterIndex:p.option.casterIndex,castKind:p.option.kind,selection:{...selection,...(programChoice?{programChoice}:{}),actionCost:p.spell.actions as 1|2}};
}
export function applyDeliveredSpellDebit(state:readonly Combatant[],change:StateChange,g:StrikeGeometry){
 const d=change.data,a=state.find(c=>c.id===change.entityId),mode=d.mode;
 if(!a||mode!=='swipe'&&mode!=='expanded'||change.source.id!== (mode==='swipe'?SPELL_SWIPE:EXPANSIVE_SPELLSTRIKE)||typeof d.optionKey!=='string'||typeof d.rank!=='number')throw Error('Invalid Spellstrike debit');
 const bound=deliveredCast(a,{actorId:a.id,optionKey:d.optionKey,rank:d.rank},mode);
 const paid=bound&&planSpellCastDebit(state,bound.selection,bound.spell,g,true);
 if(!paid?.ok)throw Error('Spellstrike casting resource unavailable: '+(paid&&!paid.ok?paid.reason:'no bound spell'));
 return paid.state.map(c=>c.id===a.id?{...c,spellstrikeSpent:true}:c);
}
export function deliveredAttackDamage(spell:SpellEntry,a:Combatant,target:Combatant):{formula:string;type:string;persistent?:DamageComponent;label:string}|undefined{
 if(!spell.isSpellAttack||!formula(spell.damageFormula)||!spell.damageType||spellEffectImmunity(target,spell,a).length)return;
 const meleeFormula=(v:string)=>spell.name.toLowerCase()==='ignition'?v.replace(/d4/g,'d6'):v;
 return {formula:meleeFormula(spell.damageFormula!),type:spell.damageType,label:spell.name,...(spell.persistentDamage?{persistent:{...spell.persistentDamage,formula:meleeFormula(spell.persistentDamage.formula)}}:{})};
}
export type DeliveryPlacement={anchorId:string;aimX:number;aimY:number;originX?:number;originY?:number};
export function deliveryPlacement(value:unknown):DeliveryPlacement|undefined{
 if(!value||typeof value!=='object')return;
 const v=value as Partial<DeliveryPlacement>;
 if(typeof v.anchorId!=='string'||!Number.isSafeInteger(v.aimX)||!Number.isSafeInteger(v.aimY)||(v.originX!==undefined||v.originY!==undefined)&&(!Number.isSafeInteger(v.originX)||!Number.isSafeInteger(v.originY)))return;
 return v as DeliveryPlacement;
}
export function deliveredAreaTargets(state:readonly Combatant[],a:Combatant,spell:SpellEntry,placement:DeliveryPlacement,g:StrikeGeometry):SaveTargetPlan|undefined{
 const anchor=state.find(t=>t.id===placement.anchorId),shape=spellAreaShape(spell);
 if(!anchor||!ownsExpansiveSpellstrike(a)||!['burst','cone','line'].includes(shape??''))return;
 const aim={x:placement.aimX,y:placement.aimY},width=footprintWidth(anchor);
 let origin:{x:number;y:number;zFt?:number;size?:string;spaceSquares?:number}=a;
 if(shape==='burst'){
  if(placement.originX!==undefined||aim.x<anchor.x||aim.x>anchor.x+width||aim.y<anchor.y||aim.y>anchor.y+width)return;
 }else if(creatureDistanceFt(a,anchor)>5){
  if(placement.originX===undefined||placement.originY===undefined)return;
  origin={x:placement.originX,y:placement.originY,zFt:getTileElevationFt(placement.originX,placement.originY,g.tileMap),size:'Medium'};
  if(creatureDistanceFt(origin,anchor)!==5||g.tileMap.get(`${origin.x},${origin.y}`)?.terrain==='wall')return;
 }else if(placement.originX!==undefined)return;
 const range=shape==='burst'?Math.max(spell.rangeFt,creatureDistanceFt(a,anchor)+5):spell.rangeFt;
 const area=resolveSpellArea(spell,origin,aim,range,g.encounter,g.tileMap);
 if(!area)return;
 const roster=spellAreaTargets(area,state,a.id,true).filter(t=>!t.mergedFamiliar);
 if(!spellAreaTargets(area,[{...anchor,defeated:false}],a.id,true).some(t=>t.id===anchor.id))return;
 return {area,targets:roster.map(t=>({id:t.id,coverBonus:spell.saveType==='reflex'?getAreaCoverBonus(t,area.origin.x,area.origin.y,g.tileMap):0}))};
}
export function deliveryPlacementChoices(state:readonly Combatant[],a:Combatant,spell:SpellEntry,anchorId:string,g:StrikeGeometry):DeliveryPlacement[]{
 const anchor=state.find(t=>t.id===anchorId);if(!anchor)return [];
 const result:DeliveryPlacement[]=[],seen=new Set<string>(),shape=spellAreaShape(spell),width=footprintWidth(anchor);
 const test=(p:DeliveryPlacement)=>{const plan=deliveredAreaTargets(state,a,spell,p,g);if(!plan)return;const key=[...plan.area!.cells].sort().join(';');if(!seen.has(key)){seen.add(key);result.push(p);}};
 if(shape==='burst'){for(let x=anchor.x;x<=anchor.x+width;x++)for(let y=anchor.y;y<=anchor.y+width;y++)test({anchorId,aimX:x,aimY:y});}
 else if(shape==='cone'||shape==='line'){
  const origins=creatureDistanceFt(a,anchor)<=5?[{x:a.x,y:a.y,remote:false}]:Array.from({length:(width+2)**2},(_,i)=>({x:anchor.x-1+i%(width+2),y:anchor.y-1+Math.floor(i/(width+2)),remote:true})).filter(o=>creatureDistanceFt(o,anchor)===5);
  // Integer aim directions covering the footprint and neighbouring squares;
  // duplicate templates are grouped by the actual affected map cells.
  for(const o of origins)for(let x=anchor.x-2;x<=anchor.x+width+1;x++)for(let y=anchor.y-2;y<=anchor.y+width+1;y++)test({anchorId,aimX:x,aimY:y,...(o.remote?{originX:o.x,originY:o.y}:{})});
 }
 return result;
}
export function deliveredSaveIssue(state:readonly Combatant[],a:Combatant,spell:SpellEntry,ids:readonly string[],g:StrikeGeometry,area:boolean){
 // Reaction-capable or linked recipients require a continuation in the
 // containing strike activity; never silently drop their response windows.
 if(!spell.saveType||ids.some(id=>!Number.isFinite(state.find(c=>c.id===id)?.saves?.[spell.saveType!])))return 'A recipient lacks the required save statistic';
 return ids.map(id=>recipientCapabilityIssue(state,a,id,{...g,defensiveWindows:false,outcomeWindows:false},area,spell)).find(Boolean);
}
export function planDeliveredSaveEffects(state:Combatant[],a:Combatant,cast:DeliveredSavePlan,selection:CastSelection,targets:SaveTargetPlan,area:boolean,id:string,g:StrikeGeometry,random:RandomSource,deferDamageIds:readonly string[]=[]){
 const spell=cast.spell,cost=spell.actions as 1|2;
 const request:ActionRequest={id,actorId:a.id,actionId:'spell:direct-save:'+(area?'area:':'')+cost,targetIds:targets.targets.map(t=>t.id),choices:{optionKey:selection.optionKey,rank:selection.rank}};
 const delivery={cast,targets:{targets:targets.targets},area,deferDamageIds};
 const result=deliveredSaveEffects(state,request,g,delivery,random);
 return {...result,changes:result.changes.map(c=>({...c,type:DELIVERY_SAVE,data:{request:json(request),delivery:json(delivery),outcome:json(c)}}))};
}
const json=(value:unknown)=>JSON.parse(JSON.stringify(value)) as Json;
export function applyWeaponDeliveredSave(state:readonly Combatant[],change:StateChange,g:StrikeGeometry){
 const d=change.data,request=d.request as unknown as ActionRequest,delivery=d.delivery as unknown as {cast:DeliveredSavePlan;targets:SaveTargetPlan;area:boolean;deferDamageIds?:readonly string[]},outcome=d.outcome as unknown as StateChange;
 const a=state.find(c=>c.id===request?.actorId),s=delivery?.cast?.spell;
 if(!a||!a.spellstrikeSpent||!s?.publishedSpellSourceId||!s.saveType||!reviewedAtomicDirectSaveSource(s,a.level)||outcome?.entityId!==change.entityId||outcome?.source.id!==change.source.id||outcome?.type!=='spell.save-outcome'||!request.targetIds.includes(change.entityId)||!a.spellcasters?.[delivery.cast.casterIndex])throw Error('Invalid delivered save receipt');
 return applyDeliveredSaveEffect([...state],request,g,delivery,outcome);
}
