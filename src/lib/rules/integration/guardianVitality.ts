import type {CharacterSheet,Combatant,ImportedFeat} from '../../../types/pf2e';
import {classLevelFeatureRequirements} from '../../characterSourceFacts';
import {lookupCompendiumFeat} from '../../pf2eRulesCompendium';

export const TOUGH_TO_KILL='class-features:U9t3cmF4eXFiF7oI';
const grantUuid='Compendium.pf2e.feats-srd.Item.Diehard';
export function guardianDiehardSource(){
 const parent=classLevelFeatureRequirements('Guardian',3)?.find(g=>g.sourceId===TOUGH_TO_KILL);
 const feat=lookupCompendiumFeat('Diehard');
 return parent?.identityResolved&&parent.choices.length===0&&parent.grants.length===1&&parent.grants[0].uuid===grantUuid&&
 feat?.sourceId?.startsWith('feats:')&&feat.rm&&feat.n==='Diehard'&&feat.c==='general'&&feat.l===1&&feat.a==='p'&&!feat.pre&&!feat.ra?feat:undefined;
}
type Owner={className?:string;level?:number;feats?:readonly ImportedFeat[]};
export function ownsToughToKill(actor:Owner):boolean{
 return actor.className==='Guardian'&&(actor.level??0)>=3&&actor.feats?.filter(f=>f.publishedFeatSourceId===TOUGH_TO_KILL&&f.category==='Feature'&&f.level===3&&f.actions==='passive').length===1;
}
export function guardianDiehardGrant(actor:Owner):ImportedFeat|undefined{
 const source=guardianDiehardSource();
 if(!source||!ownsToughToKill(actor))return;
 const matches=actor.feats?.filter(f=>f.name==='Diehard')??[];
 return matches.length===1&&matches[0].category==='Feature'&&matches[0].level===3&&!matches[0].slot&&matches[0].actions==='passive'&&
 matches[0].publishedFeatSourceId===source.sourceId&&matches[0].sourceBook===source.src?matches[0]:undefined;
}
/** Literal class-owned grant, not another elective slot. Existing Diehard
 * is preserved; its optional retraining remains a separate operation. */
export function stageGuardianDiehard(pc:CharacterSheet):ImportedFeat[]|undefined{
 const source=guardianDiehardSource();
 if(!source||pc.className!=='Guardian'||pc.level!==3)return;
 const existing=pc.feats.filter(f=>f.name==='Diehard');
 if(existing.length)return existing.length===1&&existing[0].publishedFeatSourceId===source.sourceId?[]:undefined;
 return [{id:'grant:'+TOUGH_TO_KILL+':'+source.sourceId,name:'Diehard',category:'Feature',level:3,actions:'passive',
 publishedFeatSourceId:source.sourceId,sourceBook:source.src,summary:'Granted by Tough to Kill',ruleStatus:'resolved'}];
}
/** A daily feature expenditure is stored with other daily resources and
 * survives combat settlement. No encounter reset or extra reaction cost. */
export function toughToKillProtection(actor:Combatant,proposed:number,deathThreshold:number,prior:number){
 if(actor.side!=='pc'||actor.defeated||deathThreshold<=2||proposed<3||proposed<=prior||!ownsToughToKill(actor)||
 actor.daily?.classFeatureDailyUses?.includes(TOUGH_TO_KILL))return;
 return {...actor.daily,classFeatureDailyUses:[...actor.daily?.classFeatureDailyUses??[],TOUGH_TO_KILL]};
}
