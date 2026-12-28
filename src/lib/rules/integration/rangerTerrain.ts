import type {Combatant,GridTile,RangerTerrain} from '../../../types/pf2e';
import {acquiredClassFeat} from '../../playerClassFeatOwnership';
import {rangerPreyActive} from '../../playerRules';
import {unseenStateFor} from '../combat/conditionState';
import {hasScopedEffect,replaceExclusiveScopedEffect} from '../effects/sourceScopedEffects';

export const RANGER_FAVORED_TERRAINS=['aquatic','arctic','desert','forest','mountain','plains','sky','swamp','underground'] as const satisfies readonly RangerTerrain[];
export function validRangerTerrain(value:unknown):value is RangerTerrain{
 return typeof value==='string'&&RANGER_FAVORED_TERRAINS.some(t=>t===value);
}
const ownsRanger=(actor:Partial<Combatant>,name:string,minLevel:number)=>
 actor.side==='pc'&&acquiredClassFeat(actor as Combatant,'ranger',name,minLevel);

/** Ordinary, explicitly classified nonmagical difficult terrain only. */
export function ignoresRangerTerrain(actor:Combatant,tile:GridTile|undefined):boolean{
 // Acclimated Mount (champion 4): the steed carries the terrain its champion chose.
 if(actor.companionKind==='animal_companion')return validRangerTerrain(actor.rangerFavoredTerrain)&&tile?.terrain==='difficult'&&tile.naturalTerrain===actor.rangerFavoredTerrain;
 return actor.side==='pc'&&actor.className?.trim().toLowerCase()==='ranger'&&actor.level>=2&&
  (actor.feats?.some(f=>f.category==='Class'&&f.name.trim().toLowerCase()==='favored terrain'&&f.level<=actor.level)===true||ownsTerrainMaster(actor))&&
  validRangerTerrain(actor.rangerFavoredTerrain)&&tile?.terrain==='difficult'&&tile.naturalTerrain===actor.rangerFavoredTerrain;
}
/** Terrain Master (L8 Ranger, feats:VKNxblSUxYXQYlLr): 1 hour of practice adapts favored terrain to current natural terrain. */
export function ownsTerrainMaster(actor:Partial<Combatant>):boolean{
 return ownsRanger(actor,'terrain master',8);
}
/** Nature Prowler (ranger 6): the hunted prey is Off-Guard to the ranger for the turn that begins with the ranger
 * hidden from it. Undetected counts too: it is harder to be than hidden. */
const NATURE_PROWLER='feats:p0ghAUQYzymGVpot';
export function stalkPrey(ranger:Combatant,state:readonly Combatant[]):Combatant{
 const prey=state.find(c=>c.id===ranger.huntedPreyId);
 if(!prey||prey.defeated||!ownsRanger(ranger,'nature prowler',6)||!rangerPreyActive(ranger,prey.id)||!unseenStateFor(ranger,prey))return ranger;
 return {...ranger,sourceScopedEffects:replaceExclusiveScopedEffect(ranger.sourceScopedEffects??[],ranger.id,NATURE_PROWLER,{targetId:prey.id,option:'stalked',duration:{kind:'turns',actorId:ranger.id,boundary:'end',remaining:1}})};
}
export const stalkedOffGuard=(attacker:Combatant,target:Combatant)=>
 !!attacker.sourceScopedEffects?.length&&hasScopedEffect(attacker.sourceScopedEffects,{ownerId:attacker.id,sourceId:NATURE_PROWLER,targetId:target.id,option:'stalked'});
/** Eerie Environs (L8 Ranger, feats:po0WNUVwtaEBK8LH): a Hidden ranger's Demoralize needs no shared language. Demoralize never ends Hidden here. */
export function ownsEerieEnvirons(actor:Partial<Combatant>):boolean{
 return ownsRanger(actor,'eerie environs',8);
}
