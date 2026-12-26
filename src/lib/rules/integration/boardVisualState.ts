import type {BattleMapSpriteId} from '../../../data/battleMapSpriteMetadata';
import type {Combatant,MapLightSource} from '../../../types/pf2e';
import {hasCondition} from '../combat/conditionState';
import {COMMANDER_BANNER_ITEM,commanderBannerBearer} from './commanderBanner';
import {plantedBannerCorner} from './classFeatsL4NonCoreMartial';
import {combatLightsForState} from './wispAbilities';
import {footprintWidth} from '../combat/gridGeometry';

export interface ProjectedClassEntitySprite {
 id:string;
 spriteId:BattleMapSpriteId;
 x:number;
 y:number;
 offsetXRatio:number;
 offsetYRatio:number;
 scale:number;
 opacity?:number;
 label:string;
}

/** Read-only display projection; never publish tentative actors as committed
 * state. Recalculate owner-derived lights as well as their coordinates. */
export function projectBoardDisplayLights(lights:readonly MapLightSource[],actors:readonly Combatant[]):MapLightSource[]{
 const owners=new Map(actors.map(actor=>[actor.id,actor]));
 return combatLightsForState(lights,actors).flatMap(light=>{
  if(!light.attachedToCombatantId)return [light];
  const owner=owners.get(light.attachedToCombatantId);
  return owner&&!owner.defeated?[{...light,x:owner.x,y:owner.y}]:[];
 });
}
export function projectBoardSummonAnchors(actors:readonly Combatant[],dmMode:boolean){
 return actors.filter(actor=>actor.isSummoned&&!actor.defeated&&(dmMode||actor.side!=='enemy')).map(actor=>({id:actor.id,x:actor.x,y:actor.y,span:footprintWidth(actor)}));
}
export function projectBoardClassEntitySprites(actors:readonly Combatant[],dmMode:boolean):ProjectedClassEntitySprite[]{
 const out:ProjectedClassEntitySprite[]=[];
 for(const a of actors){
  if(a.defeated||(!dmMode&&a.side==='enemy'))continue;
  const down=hasCondition(a,'Dying')||hasCondition(a,'Unconscious');
  if(a.commanderBanner?.itemId===COMMANDER_BANNER_ITEM){
   const bearer=commanderBannerBearer(actors,a),planted=plantedBannerCorner(a);
   const held=!a.commanderBanner.worn&&a.heldItemHands?.[COMMANDER_BANNER_ITEM]===1;
   if(bearer||planted||!a.commanderBanner.companionId)out.push({
    id:`banner:${a.id}`,
    spriteId:down?'cmd_banner_tattered':held?'cmd_banner_gold_crimson':'cmd_banner_blue_compass',
    x:planted?.x??bearer?.x??a.x,y:planted?.y??bearer?.y??a.y,offsetXRatio:-0.34,offsetYRatio:-0.26,scale:0.74,opacity:down?0.8:0.96,
    label:`${a.name}’s Banner`,
   });
  }
  if(!down&&a.animistApparitions?.length){
   out.push({
    id:`apparition:${a.id}`,spriteId:'animist_vessel_apparition',
    x:a.x,y:a.y,offsetXRatio:0.34,offsetYRatio:-0.28,scale:0.76,opacity:0.88,
    label:`${a.name}’s Apparition`,
   });
  }
  if(!down&&(a.psychicPsyche?.activeTurns??0)>0){
   out.push({
    id:`psyche:${a.id}`,spriteId:'psychic_mind_echo',
    x:a.x,y:a.y,offsetXRatio:0.32,offsetYRatio:-0.24,scale:0.8,opacity:0.9,
    label:`${a.name}’s Unleashed Psyche`,
   });
  }
 }
 return out;
}
