import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import type {Combatant,SpellEntry} from '../../../types/pf2e';
import type {StrikeGeometry} from './atomicStrike';
import type {primitiveSpellRow} from './primitiveSpellProfile';
import {resolveSpellArea,spellAreaTargets} from './spellTargeting';
import {vitalityRecipientMode} from '../../spellEffects';
import {selectRecipientGroup} from '../core/recipientGroups';
import {isDniFeat} from '../../compendium/contentDni';
import {compiledAllyArea,compiledTargetEmanationFt} from '../../compendium/compiledSpells';
import {directedAudienceConeFt} from './bardComposition';

type BoundPlan=NonNullable<ReturnType<typeof primitiveSpellRow>>&{directedCone?:{x:number;y:number}};
/** Directed Channel (PC1 cleric L4, feats:iojlXjVdbzi1fZGt): an area Heal or
 * Harm may be a 60-foot cone instead of the 30-foot emanation. The aim is the
 * player's cast choice (choices.directedChannel); recipients follow the cone. */
export const DIRECTED_CHANNEL='feats:iojlXjVdbzi1fZGt';
export function directedChannelAvailable(caster:Combatant,profile:BoundPlan):boolean{
 return !!profile.emanation&&!!profile.vitality&&['spells:rfZpqmj0AIIdkVIs','spells:wdA52JJnsuQWeyqz'].includes(profile.row.sourceId)&&caster.side==='pc'&&caster.level>=4&&
  !isDniFeat('Directed Channel',DIRECTED_CHANNEL)&&!!caster.feats?.some(f=>(f.publishedFeatSourceId===DIRECTED_CHANNEL||f.name.trim().toLowerCase()==='directed channel')&&f.level<=caster.level&&['Class','Archetype'].includes(f.category));
}
/** Overwhelming Harm (necromancer L4): the area Harm may reach 60 feet. It is a
 * choice of shape like Directed Channel, so it travels in the same cast choice. */
export const WIDE_HARM='60-ft-emanation';
export type ChannelShape={x:number;y:number}|typeof WIDE_HARM;
export const wideHarmAvailable=(caster:Combatant,profile:BoundPlan):boolean=>
 !!profile.emanation&&profile.row.sourceId==='spells:wdA52JJnsuQWeyqz'&&acquiredClassFeat(caster,'necromancer','overwhelming harm',4);
/** The profile with the chosen cone or wider emanation, or undefined when the choice is invalid. */
export function withDirectedChannel<P extends BoundPlan>(profile:P,caster:Combatant,aim:unknown):P|undefined{
 if(aim===undefined)return profile;
 if(aim===WIDE_HARM)return wideHarmAvailable(caster,profile)?{...profile,rangeFt:60}:undefined;
 const point=aim&&typeof aim==='object'&&!Array.isArray(aim)&&Object.keys(aim).length===2?aim as {x:unknown;y:unknown}:undefined;
 if(!point||!Number.isSafeInteger(point.x)||!Number.isSafeInteger(point.y)||!directedChannelAvailable(caster,profile))return;
 return {...profile,directedCone:{x:point.x as number,y:point.y as number}};
}
/** Geometry owns recipients, not request choices. Include the origin by
 * default, consistent with the board's ordinary Heal/Harm emanation mode.
 * Resolve the origin last within each effect group. Simultaneous settlement
 * can finish other groups even if self-damage defeats the origin. */
export function emanationCandidates(state:readonly Combatant[],caster:Combatant,profile:BoundPlan,g:Pick<StrikeGeometry,'encounter'|'tileMap'>):Combatant[]|undefined{
 if(!profile.emanation||!profile.vitality||new Set(state.map(c=>c.id)).size!==state.length)return;
 const area=profile.directedCone?resolveSpellArea({targetType:'aoeCone',rangeFt:60,areaRadiusFt:60},caster,profile.directedCone,60,g.encounter,g.tileMap):
  resolveSpellArea({targetType:'emanation',rangeFt:profile.rangeFt,areaRadiusFt:profile.rangeFt},caster,undefined,profile.rangeFt,g.encounter,g.tileMap,true);
 if(!area)return;
 return spellAreaTargets(area,state,caster.id,true).filter(t=>!t.mergedFamiliar);
}
export const SELECTIVE_ENERGY='feats:yyt2I2lGbRndXjbc';
/** Player Core, level-six Selective Energy: up to five creatures in area Heal/Harm.
 * Bind to acquired published identity rather than matching a display label. */
export function emanationExclusionLimit(caster:Combatant,profile:BoundPlan):number{
 return profile.emanation&&profile.vitality&&['spells:rfZpqmj0AIIdkVIs','spells:wdA52JJnsuQWeyqz'].includes(profile.row.sourceId)&&caster.side==='pc'&&caster.level>=6&&!isDniFeat('Selective Energy',SELECTIVE_ENERGY)&&caster.feats?.some(f=>f.publishedFeatSourceId===SELECTIVE_ENERGY&&f.level===6&&['Class','Archetype'].includes(f.category))?5:0;
}
export function primitiveEmanationTargets(state:readonly Combatant[],caster:Combatant,profile:BoundPlan,g:Pick<StrikeGeometry,'encounter'|'tileMap'>,excluded?:readonly string[]):string[]|undefined{
 const candidates=emanationCandidates(state,caster,profile,g);
 if(!candidates||!profile.vitality)return;
 const max=emanationExclusionLimit(caster,profile);
 if(excluded!==undefined&&(!max||!selectRecipientGroup(candidates,excluded,{min:0,max}).ok))return;
 const omit=new Set(excluded??[]),energy=profile.vitality.energy;
 const ids=candidates.filter(target=>!omit.has(target.id)&&vitalityRecipientMode(energy,target,target.side===caster.side,true,profile.vitality!.castigation)!=='none').map(target=>target.id);
 return [...ids.filter(id=>id!==caster.id),...ids.filter(id=>id===caster.id)];
}
/** The allies a compiled benefit's emanation reaches, or its Directed Audience
 * cone. Geometry owns the list; the caster comes last. */
export function compiledAllyTargets(state:readonly Combatant[],caster:Combatant,spell:SpellEntry,g:Pick<StrikeGeometry,'encounter'|'tileMap'>,cone?:{x:number;y:number},from:Combatant=caster):string[]|undefined{
 const reach=compiledAllyArea(spell),coneFt=cone&&directedAudienceConeFt(caster,spell,spell.rangeFt);
 if(!reach||cone&&!coneFt)return;
 const area=resolveSpellArea(coneFt?{targetType:'aoeCone',rangeFt:coneFt,areaRadiusFt:coneFt}:{targetType:'emanation',rangeFt:spell.rangeFt},from,cone,coneFt??spell.rangeFt,g.encounter,g.tileMap,true);
 if(!area)return;
 // In Tune: from an ally, the caster benefits only when standing in the area.
 if(from.id!==caster.id)return spellAreaTargets(area,state,from.id,true).filter(t=>t.side===caster.side&&!t.mergedFamiliar&&(t.id!==caster.id||reach.withSelf)).map(t=>t.id);
 return [...spellAreaTargets(area,state,caster.id).filter(t=>t.id!==caster.id&&t.side===caster.side&&!t.mergedFamiliar).map(t=>t.id),...(reach.withSelf?[caster.id]:[])];
}
/** Allies in an optional emanation around `target` when a rank grants `reach.emanationFt` (e.g. Protection rank 3+). */
export function compiledTargetEmanationRecipients(state:readonly Combatant[],caster:Combatant,target:Combatant,spell:SpellEntry,rank:number,g:Pick<StrikeGeometry,'encounter'|'tileMap'>):string[]|undefined{
 const radius=compiledTargetEmanationFt(spell.publishedSpellSourceId,rank);
 if(!radius)return;
 const area=resolveSpellArea({targetType:'emanation',rangeFt:radius,areaRadiusFt:radius},target,undefined,radius,g.encounter,g.tileMap,true);
 if(!area)return;
 return spellAreaTargets(area,state,target.id,true).filter(t=>t.side===caster.side&&!t.mergedFamiliar&&!t.defeated).map(t=>t.id);
}
/** Exact owned linked recipient; a cast cannot nominate a different creature. */
export function primitiveLinkedRecipient(state:readonly Combatant[],casterId:string,profile:Pick<BoundPlan,'linkedRecipient'>):Combatant|undefined{
 const matches=profile.linkedRecipient?state.filter(a=>a.masterCombatantId===casterId&&a.companionKind===profile.linkedRecipient&&!a.mergedFamiliar&&!a.defeated&&a.side==='pc'):[];
 return matches.length===1?matches[0]:undefined;
}
