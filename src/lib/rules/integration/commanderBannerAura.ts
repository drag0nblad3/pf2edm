import {withAuras} from './combatReadProjection';
import {hasCondition} from '../combat/conditionState';
import type {Combatant,SaveKey} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import type {StrikeGeometry} from './atomicStrike';
import {commanderBannerReady,COMMANDER_BANNER_SOURCE} from './commanderBanner';
import {creatureDistanceFt} from '../combat/gridGeometry';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import {combatLightsForState} from './wispAbilities';

export type BannerGeometry=Pick<StrikeGeometry,'encounter'|'tileMap'|'lightSources'|'darknessZones'>;
/** Live spatial contribution to Will saves and DCs versus fear only.
 * Recomputed from actual carry state and visibility; never persisted as
 * a condition or added to the base sheet statistic. */
function bannerFearModifiers(state:readonly Combatant[],recipient:Combatant,save:SaveKey,traits:readonly string[]|undefined,g:BannerGeometry|undefined):NumericModifier[]{
 if(!g||save!=='will'||!traits?.some(t=>t.trim().toLowerCase()==='fear')||recipient.defeated||recipient.side==='enemy'||
 recipient.conditions.some(c=>c.name==='Blinded'||c.name==='Unconscious')||recipient.immunities?.some(t=>['mental','emotion','visual'].includes(t.trim().toLowerCase()))||recipient.traits?.some(t=>t.trim().toLowerCase()==='mindless'))return [];
 const lights=combatLightsForState(g.lightSources,state);
 return state.filter(a=>commanderBannerReady(a)&&creatureDistanceFt(a,recipient)<=30&&
 !checkCreatureLine(recipient,a,g.tileMap,30).blocked&&getTargetVisibilityState(recipient,a,g.encounter,g.tileMap,lights,g.darknessZones).state!=='hidden')
 .map(a=>({source:COMMANDER_BANNER_SOURCE+':'+a.id,type:'status',value:1}));
}
/** Every ally's aura that helps this save: a commander's banner, and a marshal's aura against fear or, in Inspiring Marshal Stance, against mental effects. */
export function auraSaveModifiers(state:readonly Combatant[],recipient:Combatant,save:SaveKey,traits:readonly string[]|undefined,g:BannerGeometry|undefined):NumericModifier[]{
 if(!g||!traits?.length||recipient.side!=='pc')return bannerFearModifiers(state,recipient,save,traits,g);
 const against=new Set(traits.map(t=>t.trim().toLowerCase())),lit=withAuras(state,recipient,g.tileMap);
 const helps=against.has('fear')&&hasCondition(lit,'Marshal Aura')||against.has('mental')&&hasCondition(lit,'Inspiring Marshal Aura');
 return [...bannerFearModifiers(state,recipient,save,traits,g),...(helps?[{source:'Marshal Aura',type:'status' as const,value:1}]:[])];
}
