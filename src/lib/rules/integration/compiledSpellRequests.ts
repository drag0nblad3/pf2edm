import {projectHeldWeaponAreaChoice} from '../../compendium/primitiveSpellDisplay';
import type {Combatant,SpellEntry} from '../../../types/pf2e';
import type {ActionRequest} from '../core/contracts';
import type {CastExecutionSelection} from './spellCastResources';
import type {StrikeGeometry} from './atomicStrike';
import {primitiveSpellRow} from './primitiveSpellBinding';
import {resolveSpellArea} from './spellTargeting';
import {compiledAllyTargets,primitiveEmanationTargets,withDirectedChannel,type ChannelShape} from './primitiveSpellRecipients';
import {planAtomicSaveTargets,planReviewedMultiAreaCast} from './atomicSpellTargetPlan';
import {warpPoint,warpedState} from './warpSpace';
import {inTuneOrigin} from './spellshapeRiders';
import {shapeSpell,spellshapeKind,type SpellshapeChoice} from './spellshapes';
export const costs=[1,2,3] as const;
export const actionId=(cost:number)=>'spell:compiled-effect:'+cost;
export function compiledEffectSpellRequest(id:string,selection:CastExecutionSelection,targetId:string|readonly string[]):ActionRequest{
 return {id,actorId:selection.actorId,actionId:actionId(selection.actionCost),targetIds:typeof targetId==='string'?[targetId]:[...targetId],choices:{optionKey:selection.optionKey,rank:selection.rank,...(selection.programChoice!==undefined?{programChoice:selection.programChoice}:{}),...(selection.warpFrom?{warpFrom:{...selection.warpFrom}}:{})}};
}
export function compiledAllocatedSpellRequest(id:string,selection:CastExecutionSelection,projectileTargets:readonly string[]):ActionRequest{
 const request=compiledEffectSpellRequest(id,selection,[...new Set(projectileTargets)]);
 return {...request,choices:{...request.choices,projectileTargets:[...projectileTargets]}};
}
/** Area selections use the same authoritative geometry plan as native area
 * saves. Client coordinates are a choice, never a supplied recipient list. */
export function compiledAreaSpellRequest(id:string,selection:CastExecutionSelection,aim:{x:number;y:number}|undefined,state:readonly Combatant[],published:SpellEntry,g:StrikeGeometry,shape?:SpellshapeChoice):ActionRequest|undefined{
 const caster=warpedState(state,selection.actorId,selection.warpFrom,g.tileMap).find(a=>a.id===selection.actorId);
 published=projectHeldWeaponAreaChoice(published,selection.programChoice);
 const profile=caster&&primitiveSpellRow(published,caster,selection.actionCost,selection.programChoice);
 if(profile?.multiArea)return;
 const shapeKind=shape&&spellshapeKind(shape),spell=shape?shapeKind&&shapeSpell(published,shapeKind,selection.actionCost):published;
 if(!spell)return;
 if(caster&&profile?.terrainOnly){
  const around=profile.area?.type==='emanation';
  if(!around&&!aim||!resolveSpellArea(spell,caster,around?undefined:aim,profile.rangeFt,g.encounter,g.tileMap))return;
  const request=compiledEffectSpellRequest(id,selection,[]);
  return {...request,choices:{...request.choices,areaAim:around?null:{x:aim!.x,y:aim!.y},...(shape?{spellshape:shape}:{})}};
 }
 const plan=planAtomicSaveTargets(state,selection.actorId,spell,{kind:'area',aim},g.encounter,g.tileMap,undefined,selection.warpFrom);
 if(!plan.ok||!plan.plan.targets.length&&!profile?.areaTerrain)return;
 const request=compiledEffectSpellRequest(id,selection,plan.plan.targets.map(t=>t.id));
 return {...request,choices:{...request.choices,areaAim:aim?{x:aim.x,y:aim.y}:null,...(shape?{spellshape:shape}:{})}};
}
export function compiledMultiAreaSpellRequest(id:string,selection:CastExecutionSelection,aims:readonly {x:number;y:number}[],state:readonly Combatant[],spell:SpellEntry,g:StrikeGeometry):ActionRequest|undefined{
 state=warpedState(state,selection.actorId,selection.warpFrom,g.tileMap);
 const caster=state.find(a=>a.id===selection.actorId),profile=caster&&primitiveSpellRow(spell,caster,selection.actionCost,selection.programChoice);
 if(!profile?.multiArea)return;
 const plan=planReviewedMultiAreaCast(state,selection.actorId,spell,profile.multiArea,aims,g.encounter,g.tileMap);
 if(!plan.ok||!plan.targetIds.length)return;
 const request=compiledEffectSpellRequest(id,selection,plan.targetIds);
 return {...request,choices:{...request.choices,areaAims:aims.map(a=>({x:a.x,y:a.y}))}};
}
/** Rebuild the affected roster from geometry and an optional owned exclusion policy. */
export function compiledEmanationSpellRequest(id:string,selection:CastExecutionSelection,state:readonly Combatant[],spell:SpellEntry,g:StrikeGeometry,excluded?:readonly string[],directedChannel?:ChannelShape):ActionRequest|undefined{
 const caster=state.find(a=>a.id===selection.actorId),raw=caster&&primitiveSpellRow(spell,caster,selection.actionCost,selection.programChoice);
 const profile=raw&&caster&&directedChannel?withDirectedChannel(raw,caster,directedChannel):raw;
 if(!caster||!profile?.emanation)return;
 const ids=primitiveEmanationTargets(state,caster,profile,g,excluded);
 if(!ids?.length)return;
 const base=compiledEffectSpellRequest(id,selection,ids);
 const request=directedChannel?{...base,choices:{...base.choices,directedChannel:typeof directedChannel==='string'?directedChannel:{x:directedChannel.x,y:directedChannel.y}}}:base;
 return excluded===undefined?request:{...request,choices:{...request.choices,areaExcludedIds:[...excluded]}};
}
/** Every ally the benefit reaches. The caster chooses only a cone's direction. */
export function compiledAllySpellRequest(id:string,selection:CastExecutionSelection,state:readonly Combatant[],spell:SpellEntry,g:StrikeGeometry,cone?:{x:number;y:number},shape?:SpellshapeChoice):ActionRequest|undefined{
 const caster=state.find(a=>a.id===selection.actorId),from=caster&&inTuneOrigin(state,caster,shape),ids=caster&&(shape===undefined||shape==='harmonize'||shape==='fortissimo'||shape==='lingering'||from)?compiledAllyTargets(state,caster,spell,g,cone,from):undefined;
 if(!ids?.length)return;
 const plain=compiledEffectSpellRequest(id,selection,ids),request=shape?withSpellshape(plain,shape):plain;
 return cone?{...request,choices:{...request.choices,areaAim:{x:cone.x,y:cone.y}}}:request;
}
export function selectionFor(request:ActionRequest):CastExecutionSelection|undefined{
 const cost=costs.find(c=>actionId(c)===request.actionId),key=request.choices?.optionKey,rank=request.choices?.rank,programChoice=request.choices?.programChoice;
 if(!cost||typeof key!=='string'||typeof rank!=='number'||Object.keys(request.choices??{}).some(k=>k!=='optionKey'&&k!=='rank'&&k!=='projectileTargets'&&k!=='areaAim'&&k!=='areaAims'&&k!=='areaExcludedIds'&&k!=='deliveryId'&&k!=='programChoice'&&k!=='gustingAfter'&&k!=='spellshape'&&k!=='bloodMagic'&&k!=='bloodMove'&&k!=='communalHealingId'&&k!=='castigation'&&k!=='directedChannel'&&k!=='devotionFeat'&&k!=='bonusType'&&k!=='grantedMove'&&k!=='mentalBalm'&&k!=='illusion'&&k!=='warpFrom'&&k!=='tether'&&k!=='sendItem')||programChoice!==undefined&&typeof programChoice!=='string'||request.choices?.warpFrom!==undefined&&!warpPoint(request.choices.warpFrom))return;
 const warpFrom=warpPoint(request.choices?.warpFrom);
 return {actorId:request.actorId,optionKey:key,rank,actionCost:cost,...(typeof programChoice==='string'?{programChoice}:{}),...(warpFrom?{warpFrom}:{})};
}
/** Compose a spellshape with a compiled cast. Area recipients are planned
 * from the shaped spell, since Widen Spell changes the area. */
/** Choose a blood magic effect for a compiled cast (sorcerer bloodline spell). */
export function withBloodMagic(request:ActionRequest,id:string,move?:{x:number;y:number}|{vector:readonly [number,number]}):ActionRequest{
 return {...request,choices:{...request.choices,bloodMagic:id,...(move?{bloodMove:move}:{})}};
}
export function withSpellshape(request:ActionRequest,kind:SpellshapeChoice):ActionRequest{
 return {...request,choices:{...request.choices,spellshape:kind}};
}
/** The damage type a status bonus goes to, when the spell's one roll deals several. */
export function withBonusType(request:ActionRequest,type:string):ActionRequest{
 return {...request,choices:{...request.choices,bonusType:type}};
}
