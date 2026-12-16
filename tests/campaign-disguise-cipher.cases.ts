import assert from 'node:assert/strict';
import type {CharacterSheet,ExplorationHotspot,ImportedFeat} from '../src/types/pf2e';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {resolveExplorationCheck} from '../src/lib/campaignExploration';
import {hotspotMinutes} from '../src/lib/campaigns/explorationTime';
const source=(name:string,category:ImportedFeat['category'],level:number,id:string)=>({...classifyImportedFeat(name,category,level),publishedFeatSourceId:id});
export function verifyDisguiseAndCipherFeats(base:CharacterSheet){
 const actor={...base,level:4,lores:[],skills:{...base.skills,deception:{...base.skills.deception,profRank:4 as const,modifier:11},society:{...base.skills.society,profRank:4 as const,modifier:11}},
 feats:[source('Bellflower Tiller Dedication','Archetype',2,'feats:dwL0Y0P2x4pn2cft'),source('Unassuming Laborer','Skill',4,'feats:tHORuuSEUZEE5S1N'),source('Linguist Dedication','Archetype',2,'feats:u6SDVWbzHnBBPNMo'),source('Multilingual Cipher','Skill',4,'feats:B4nuabUvA1rk7Hej')]};
 const plain={...actor,feats:[]};
 const h:ExplorationHotspot={id:'laborer',label:'Generic worker disguise',description:'Impersonate a worker, not a specific person',skill:'deception',checkAction:'impersonate-simple',isSecret:true,dc:18,timeMinutes:10,genericLaborer:true,outcomes:{success:'Accepted',failure:'Rejected'}};
 const check=(hotspot:ExplorationHotspot,pc:CharacterSheet)=>resolveExplorationCheck(hotspot,[pc],pc.id)?.modifier;
 assert.equal(check(h,actor),check(h,plain)!+2);
 assert.equal(hotspotMinutes(h,actor,'deception'),1);
 assert.equal(hotspotMinutes(h,plain,'deception'),10);
 const individual={...h,genericLaborer:undefined};
 assert.equal(check(individual,actor),check(individual,plain));
 assert.equal(hotspotMinutes(individual,actor,'deception'),10);
 const rootless={...actor,feats:actor.feats.filter(f=>f.name!=='Bellflower Tiller Dedication')};
 assert.equal(check(h,rootless),check(h,plain));
 const writing:ExplorationHotspot={...h,id:'cipher',label:'Decipher message',description:'Read a coded message',skill:'society',checkAction:'decipher-writing',genericLaborer:undefined};
 assert.equal(check(writing,actor),check(writing,plain)!+1);
 const noLinguist={...actor,feats:actor.feats.filter(f=>f.name!=='Linguist Dedication')};
 assert.equal(check(writing,noLinguist),check(writing,plain));
 const trained={...actor,skills:{...actor.skills,society:{...actor.skills.society,profRank:2 as const}}};
 assert.equal(check(writing,trained),check(writing,{...trained,feats:[]}));
}
