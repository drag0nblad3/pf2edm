import type {Combatant,GridTile,RangerTerrain} from '../../../types/pf2e';
export const RANGER_FAVORED_TERRAINS=['aquatic','arctic','desert','forest','mountain','plains','sky','swamp','underground'] as const satisfies readonly RangerTerrain[];
export function validRangerTerrain(value:unknown):value is RangerTerrain{
 return typeof value==='string'&&RANGER_FAVORED_TERRAINS.some(t=>t===value);
}
/** Ordinary, explicitly classified nonmagical difficult terrain only. */
export function ignoresRangerTerrain(actor:Combatant,tile:GridTile|undefined):boolean{
 // Acclimated Mount (champion 4): the steed carries the terrain its champion chose.
 if(actor.companionKind==='animal_companion')return validRangerTerrain(actor.rangerFavoredTerrain)&&tile?.terrain==='difficult'&&tile.naturalTerrain===actor.rangerFavoredTerrain;
 return actor.side==='pc'&&actor.className?.trim().toLowerCase()==='ranger'&&actor.level>=2&&
  actor.feats?.some(f=>f.category==='Class'&&f.name.trim().toLowerCase()==='favored terrain'&&f.level<=actor.level)===true&&
  validRangerTerrain(actor.rangerFavoredTerrain)&&tile?.terrain==='difficult'&&tile.naturalTerrain===actor.rangerFavoredTerrain;
}
