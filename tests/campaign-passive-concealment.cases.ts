import assert from 'node:assert/strict';
import type {CharacterSheet,ExplorationHotspot} from '../src/types/pf2e';
import {resolveExplorationCheck,resolveExplorationAttempt} from '../src/lib/campaignExploration';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
export function verifyPassiveConcealment(base:CharacterSheet){
// The existing authored check and typed modifier path owns passive concealment.
{
 const conceal:ExplorationHotspot={id:'conceal',label:'Hide an object',description:'Pass a passive observer',skill:'stealth',checkAction:'conceal-object-passive',concealObject:{small:true,lightBulkOrLess:true},isSecret:true,dc:18,outcomes:{success:'Hidden',failure:'Seen',criticalFailure:'Obvious',criticalSuccess:'Completely hidden'}};
 const smuggler={...base,level:3,skills:{...base.skills,stealth:{profRank:2 as const,modifier:8},thievery:{profRank:2 as const,modifier:12}},feats:[{...classifyImportedFeat('Experienced Smuggler','Skill',1),publishedFeatSourceId:'feats:t3btih0O5RUwWynt'}]};
 const check=resolveExplorationCheck(conceal,[smuggler],'auto')!;
 let rolls=0;
 const result=resolveExplorationAttempt(conceal,check,()=>{rolls++;return 1;});
 assert.equal(rolls,1);assert.equal(result?.check?.natural,10);assert.equal(result?.succeeded,true);
 assert.equal(resolveExplorationAttempt(conceal,check,()=>20)?.check?.natural,20);
 assert.equal(resolveExplorationAttempt(conceal,check,()=>{throw Error('fixed result rolled')},9)?.succeeded,false);
 const master={...smuggler,level:7,skills:{...smuggler.skills,stealth:{profRank:6 as const,modifier:12}}};
 assert.equal(resolveExplorationAttempt(conceal,resolveExplorationCheck(conceal,[master],'auto'),()=>2)?.check?.natural,15);
 const legendary={...master,level:15,skills:{...master.skills,stealth:{profRank:8 as const,modifier:22}}};
 assert.equal(resolveExplorationAttempt(conceal,resolveExplorationCheck(conceal,[legendary],'auto'),()=>{throw Error('automatic success rolled')})?.succeeded,true);
 const ordinary={...smuggler,feats:[]};
 assert.equal(resolveExplorationAttempt(conceal,resolveExplorationCheck(conceal,[ordinary],'auto'),()=>1)?.check?.natural,1);
 const wrong={...smuggler,feats:smuggler.feats.map(f=>({...f,sourceLink:undefined,publishedFeatSourceId:'feats:wrong'}))};
 assert.equal(resolveExplorationAttempt(conceal,resolveExplorationCheck(conceal,[wrong],'auto'),()=>1)?.check?.natural,1);
 const large={...conceal,concealObject:{small:false,lightBulkOrLess:true}};
 assert.equal(resolveExplorationAttempt(large,resolveExplorationCheck(large,[smuggler],'auto'),()=>1)?.check?.natural,1);
 const legerdemain={...smuggler,feats:[...smuggler.feats,{...classifyImportedFeat('Concealing Legerdemain','Skill',1),publishedFeatSourceId:'feats:B9cQLRHtXoLlF0iR'}]};
 const substituted=resolveExplorationCheck(conceal,[legerdemain],'auto')!;
 assert.equal(substituted.actionSkill,'thievery');
 assert.equal(resolveExplorationAttempt(conceal,substituted,()=>1)?.check?.natural,1);
 const heavy={...conceal,concealObject:{small:true,lightBulkOrLess:false}};
 assert.equal(resolveExplorationCheck(heavy,[legerdemain],'auto')?.actionSkill,'stealth');
 const legendaryBoth={...legendary,skills:{...legendary.skills,thievery:{profRank:8 as const,modifier:30}},feats:legerdemain.feats};
 assert.equal(resolveExplorationCheck(conceal,[legendaryBoth],'auto')?.actionSkill,'stealth');
 assert.equal(resolveExplorationCheck({...conceal,isSecret:false},[legerdemain],'auto'),undefined);
 assert.equal(resolveExplorationCheck({...conceal,concealObject:undefined},[legerdemain],'auto'),undefined);
}

}
