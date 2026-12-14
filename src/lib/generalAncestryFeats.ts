import type {CharacterSheet,ImportedFeat} from '../types/pf2e';
import {listCompendiumFeats,normalizeRulesName} from './pf2eRulesCompendium';
import {checkFeatEligibility,contextFromCharacter} from './rulesFilter';
import {classifyImportedFeat} from './pf2eCompendium';
import {isDniFeat} from './compendium/contentDni';
import {ancestralParagonSource,ownedAncestryGeneralRoot} from './generalAncestryAccess';

/** Existing native action/passive routes with no unmodeled acquisition choice.
 * Expand as additional ancestry grants receive their own acquisition ports. */
const children=new Set([
 'feats:QZb0Utg0WFPf2Qg0', // Goblin Song
 'feats:Iqv8qj7ym63YjexN', // Catfolk Dance
 'feats:weYZzyMmlCIC2TZt', // Grasping Reach
 'feats:xzpMQ2ZRn9zC23XG', // Scamper
 'feats:ZbRVqf14RTJJIZXG', // Halfling Luck
 'feats:PlhPpdwIV0rIAJ8K', // Orc Ferocity
 'feats:UwH0sGIthv8kiPUt', // Goblin Scuttle
 'feats:C1R4wd6G46CAVIn7', // Unburdened Iron
 'feats:sJ7WTLDwAbIA9Elc', // Burn It!
 'feats:AogIo1gHLdz7DyHx', // Forlorn
 'feats:uW0VSyy75YrsvtWz', // Unwavering Mien
 'feats:oeGowXO2P6rHbZfY', // Very Sneaky
 'feats:ehvHedIwPcxq9cRt', // Sure Feet
 'feats:kCO4r8NOm8E2T3eH', // Nimble Elf
]);
export function paragonOptions(pc:CharacterSheet):string[]{
 if(pc.source!=='builder'||pc.level<3||ownedAncestryGeneralRoot(pc.feats,pc.level,ancestralParagonSource))return [];
 const ctx=contextFromCharacter(pc);
 return listCompendiumFeats().filter(f=>f.sourceId&&children.has(f.sourceId)&&f.c==='ancestry'&&f.l===1&&!f.ra&&!f.t.includes('lineage')&&
  !isDniFeat(f.n,f.sourceId)&&checkFeatEligibility(f,ctx,{slotLevel:1}).status==='ok'&&
  !pc.feats.some(x=>x.publishedFeatSourceId===f.sourceId||normalizeRulesName(x.name)===normalizeRulesName(f.n))&&
  !(normalizeRulesName(pc.heritage)==='jinxed halfling'&&f.sourceId==='feats:ZbRVqf14RTJJIZXG')).map(f=>f.n).sort();
}
export function acquireParagonChild(pc:CharacterSheet,root:ImportedFeat):CharacterSheet|undefined{
 if(root.publishedFeatSourceId!==ancestralParagonSource||!root.slot||!root.extra||ownedAncestryGeneralRoot(pc.feats,pc.level,ancestralParagonSource)!==root)return;
 const before={...pc,feats:pc.feats.filter(f=>f.id!==root.id)};
 if(!paragonOptions(before).includes(root.extra))return;
 const child=classifyImportedFeat(root.extra,'Ancestry',root.level);
 if(!child.publishedFeatSourceId||!children.has(child.publishedFeatSourceId))return;
 return {...pc,feats:[...pc.feats,{...child,id:root.id+':grant:'+child.publishedFeatSourceId,slot:'Ancestral Paragon grant'}],
  speedFt:pc.speedFt+(child.publishedFeatSourceId==='feats:kCO4r8NOm8E2T3eH'?5:0)};
}
