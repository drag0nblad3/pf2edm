import type {ImportedFeat} from '../types/pf2e';
import {classifyImportedFeat} from './pf2eCompendium';
import {isDniFeat} from './compendium/contentDni';
import {ownedArchetypeGrant} from './rules/imports/archetypeGrants';

export const pirateTrainingId='feats:i86JRWsFRpfEJnZP';
const children=[{name:'Combat Climber',id:'feats:09PurtIanNUPfNRq'},{name:'Underwater Marauder',id:'feats:iOY6YfGBaOvMNAor'}] as const;
type Owner={level:number;feats:readonly ImportedFeat[]};
export function pirateTrainingGrant(owner:Owner){
 return ownedArchetypeGrant({...owner,side:'pc'},'pirateWeapons');
}
export function pirateTrainingChildOptions(owner:Owner):string[]{
 const parent=pirateTrainingGrant(owner);
 if(!parent)return [];
 return children.filter(c=>!isDniFeat(c.name,c.id)&&classifyImportedFeat(c.name,'Feature',parent.feat.level).publishedFeatSourceId===c.id).map(c=>c.name);
}
/** No automatic default, extra purchased slot, or duplicate child. The grant
 * is attached to the parent's actual acquisition level, not current level. */
export function projectPirateTrainingChoice(owner:Owner,choice:string|undefined):ImportedFeat[]|undefined{
 const parent=pirateTrainingGrant(owner);
 if(!parent||!choice||!pirateTrainingChildOptions(owner).includes(choice))return;
 const child=children.find(c=>c.name===choice)!;
 const matches=owner.feats.filter(f=>f.name===child.name||f.publishedFeatSourceId===child.id||f.sourceLink?.documentId===child.id);
 if(matches.length&&(matches.length!==1||matches[0].name!==child.name||matches[0].publishedFeatSourceId!==child.id||matches[0].level>parent.feat.level))return;
 const feats=owner.feats.map(f=>f===parent.feat?{...f,extra:choice}:f);
 if(matches.length)return feats;
 const grant=classifyImportedFeat(child.name,'Feature',parent.feat.level);
 return [...feats,{...grant,slot:'Granted by Pirate Combat Training'}];
}
