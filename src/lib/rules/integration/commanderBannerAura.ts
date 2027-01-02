import {cavalierBannerModifiers} from './ridingOrders';
import {wardSaveModifiers} from './temporaryBattlefieldTerrain';
import {ownsImplementAdept,regaliaBearers} from './implementAdept';
import {withAuras} from './combatReadProjection';
import {hasCondition} from '../combat/conditionState';
import type {Combatant,SaveKey} from '../../../types/pf2e';
import type {NumericModifier} from '../resolution/modifiers';
import type {StrikeGeometry} from './atomicStrike';
import {commanderBannerBearer,COMMANDER_BANNER_SOURCE} from './commanderBanner';
import {plantedBannerCorner,plantedBannerContains} from './classFeatsL4NonCoreMartial';
import {creatureDistanceFt,getTileElevationFt} from '../combat/gridGeometry';
import {checkCreatureLine,getTargetVisibilityState} from '../combat/visibility';
import {combatLightsForState} from './wispAbilities';

export type BannerGeometry=Pick<StrikeGeometry,'encounter'|'tileMap'|'lightSources'|'darknessZones'>;
/** Shared visual, mental banner area. The bounded planted burst and mobile
 * physical bearer use the same eligibility gate, including walls and sight. */
export function commanderBannerAffects(state:readonly Combatant[],owner:Combatant,recipient:Combatant,g:BannerGeometry|undefined):boolean{
 if(!g||owner.side!==recipient.side||recipient.defeated||recipient.side==='enemy'||recipient.conditions.some(c=>c.name==='Blinded'||c.name==='Unconscious')||recipient.immunities?.some(t=>['mental','emotion','visual'].includes(t.trim().toLowerCase()))||recipient.traits?.some(t=>t.trim().toLowerCase()==='mindless'))return false;
 const lights=combatLightsForState(g.lightSources,state);
 const corner=plantedBannerCorner(owner);
 if(corner){
  if(!plantedBannerContains(owner,recipient,40,g))return false;
  const x=Math.min(g.encounter.gridWidth-1,Math.max(0,recipient.x<corner.x?corner.x-1:corner.x));
  const y=Math.min(g.encounter.gridHeight-1,Math.max(0,recipient.y<corner.y?corner.y-1:corner.y));
  const origin={...owner,id:'banner:'+owner.id,x,y,zFt:getTileElevationFt(x,y,g.tileMap),size:'Small' as const,conditions:[]};
  return getTargetVisibilityState(recipient,origin,g.encounter,g.tileMap,lights,g.darknessZones).state!=='hidden';
 }
 const bearer=commanderBannerBearer(state,owner);
 return !!bearer&&creatureDistanceFt(bearer,recipient)<=30&&!checkCreatureLine(recipient,bearer,g.tileMap,30).blocked&&getTargetVisibilityState(recipient,bearer,g.encounter,g.tileMap,lights,g.darknessZones).state!=='hidden';
}
/** Live Will contribution, not persisted as a condition or base modifier. */
function bannerFearModifiers(state:readonly Combatant[],recipient:Combatant,save:SaveKey,traits:readonly string[]|undefined,g:BannerGeometry|undefined):NumericModifier[]{
 if(!g||save!=='will'||!traits?.some(t=>t.trim().toLowerCase()==='fear'))return [];
 return state.filter(a=>commanderBannerAffects(state,a,recipient,g)).map(a=>({source:COMMANDER_BANNER_SOURCE+':'+a.id,type:'status',value:1}));
}
/** Every ally's aura that helps this save: a commander's banner, and a marshal's aura against fear or, in Inspiring Marshal Stance, against mental effects. */
export function auraSaveModifiers(state:readonly Combatant[],recipient:Combatant,save:SaveKey,traits:readonly string[]|undefined,g:BannerGeometry|undefined):NumericModifier[]{
 return [...wardSaveModifiers(state,recipient,traits),...allyAuraSaveModifiers(state,recipient,save,traits,g)];
}
function allyAuraSaveModifiers(state:readonly Combatant[],recipient:Combatant,save:SaveKey,traits:readonly string[]|undefined,g:BannerGeometry|undefined):NumericModifier[]{
 if(!g||!traits?.length||recipient.side!=='pc')return bannerFearModifiers(state,recipient,save,traits,g);
 const against=new Set(traits.map(t=>t.trim().toLowerCase())),lit=withAuras(state,recipient,g.tileMap);
 const helps=against.has('fear')&&hasCondition(lit,'Marshal Aura')||against.has('mental')&&hasCondition(lit,'Inspiring Marshal Aura');
 const regalia=(against.has('fear')||against.has('mental'))&&regaliaBearers(state,recipient,(a,feet)=>creatureDistanceFt(a,recipient)<=feet&&!checkCreatureLine(recipient,a,g.tileMap).blocked&&getTargetVisibilityState(recipient,a,g.encounter,g.tileMap,combatLightsForState(g.lightSources,state),g.darknessZones).state!=='hidden')
  .some(a=>against.has('fear')||ownsImplementAdept(a,'regalia'));
 return [...bannerFearModifiers(state,recipient,save,traits,g),...(regalia?[{source:'Regalia aura',type:'status' as const,value:1}]:[]),...(helps?[{source:'Marshal Aura',type:'status' as const,value:1}]:[]),...(save==='will'&&against.has('fear')?cavalierBannerModifiers(state,recipient):[])];
}
