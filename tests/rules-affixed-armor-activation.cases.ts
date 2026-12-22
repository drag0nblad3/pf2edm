import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {hero,enemy,blocker,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {initialCombatantSnapshot,dispatchCombatAction,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {pendingCombatPrompt,combatPromptDecision} from '../src/lib/rules/integration/combatPrompt';
import {affixedTalismanStock} from '../src/lib/rules/integration/talismanStock';
import {activateAffixedRequest,activeArmorTalismanMarker} from '../src/lib/rules/integration/affixedArmorActivation';
import {endTurnRequest,executeEndTurn,resumeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {survivalChoices} from '../src/lib/rules/effects/survivalReaction';
import {lookupEquipment} from '../src/lib/equipmentCompendium';

const ROSE='equipment:MBKnfr5EW60lpWBL',SCALE='equipment:4MfrhRlz4VeYtYVn';
const wearing=(actor:Combatant,sourceId:string):Combatant=>{
 const stock=affixedTalismanStock(lookupEquipment(sourceId),'talisman',1)!;
 return {...actor,conditions:actor.conditions??[],consumables:[stock],carriedItems:[{id:'on-armor',name:stock.name,hands:1,drawAllowed:false,consumableId:stock.id,affixedToArmor:true,affixedSourceId:sourceId}]};
};
const own={...geometry,strike:{...geometry.strike,turnOwnerId:'hero',defensiveWindows:true,outcomeWindows:true}};
const g={...geometry,strike:{...geometry.strike,turnOwnerId:'enemy',defensiveWindows:true,outcomeWindows:true}};
const maul={...enemy.weapons[0],attackBonus:30,damageBonus:20};
/** Answers each prompt with the first offered action in `wanted`. */
const struck=(target:Combatant,wanted:readonly string[])=>{
 const offers:string[][]=[];
 let run=dispatchCombatAction(initialCombatantSnapshot([{...enemy,weapons:[maul]},target]),strikeRequest('blow','enemy',target.id,maul.id),0,g,{next:()=>.4});
 for(let n=0;run.snapshot.pending&&n<5;n++){
  const prompt=pendingCombatPrompt(run.snapshot)!;
  offers.push(prompt.choices.map(c=>c.actionId));
  run=resumeCombatAction(JSON.parse(JSON.stringify(run.snapshot)),combatPromptDecision(prompt,prompt.choices.find(c=>wanted.includes(c.actionId))?.id??null),run.snapshot.revision,g,{next:()=>.4});
 }
 assert.ok(run.route.route==='resolver'&&run.route.result.status==='completed',JSON.stringify(run.route));
 return {offers,after:run.snapshot.state.find(c=>c.id===target.id)!};
};
// The reaction pays for Shield Block, and the rose still answers what gets through.
const shielded=wearing({...blocker,currentHp:10,reactionAvailable:true} as Combatant,ROSE);
const both=struck(shielded,['reaction:shield-block',ROSE]);
assert.deepEqual(both.offers,[['reaction:shield-block'],[ROSE]]);
assert.equal(both.after.reactionAvailable,false);
assert.ok(both.after.shield!.currentHp<100);
assert.ok(both.after.currentHp>=7&&both.after.currentHp<=21&&!both.after.conditions.some(c=>c.name==='Wounded'||c.name==='Dying'));
assert.equal(both.after.consumables![0].usedThisSession,1);
const blockOnly=struck(shielded,['reaction:shield-block']);
assert.equal(blockOnly.after.currentHp,0);assert.equal(blockOnly.after.consumables![0].usedThisSession,0);
assert.deepEqual(struck({...shielded,currentHp:90},['reaction:shield-block']).offers,[['reaction:shield-block']],'only a blow that would drop the wearer');
// An orc with Orc Ferocity chooses between the two.
const orc=wearing({...hero,id:'comb-pc-hero',currentHp:5,maxHp:60,reactionAvailable:true,sourceCharacterId:'hero',level:4,playerAncestry:'Orc',playerHeritage:'Hold-Scarred Orc',
 feats:[{id:'feats:PlhPpdwIV0rIAJ8K',publishedFeatSourceId:'feats:PlhPpdwIV0rIAJ8K',name:'Orc Ferocity',level:1,category:'Ancestry',slot:'Ancestry Feat 1',summary:'',ruleStatus:'automated'}]} as Combatant,ROSE);
assert.deepEqual(survivalChoices(orc,5,false),[true,ROSE]);
const rose=struck(orc,[ROSE]),ferocity=struck(orc,['reaction:orc-ferocity']);
assert.deepEqual(rose.offers,ferocity.offers);
assert.deepEqual([rose.after.reactionAvailable,rose.after.daily?.classFeatureDailyUses,rose.after.consumables![0].usedThisSession],[true,undefined,1]);
assert.deepEqual([ferocity.after.currentHp,ferocity.after.reactionAvailable,ferocity.after.consumables![0].usedThisSession],[1,false,0]);
assert.throws(()=>applyCombatDamage([hero as Combatant],{targetId:'hero',rawDamage:hero.currentHp,damageType:'fire',extra:{orcFerocity:ROSE}},undefined,()=>1),/no longer eligible/);
// Persistent damage at the end of the wearer's own turn is a trigger too, and
// "your next turn" is then the one after this.
const burning=wearing({...hero,currentHp:2,maxHp:60,conditions:[{name:'Persistent Damage',damageType:'fire',damageFormula:'5'}]} as Combatant,ROSE);
const boundary=(accept:boolean)=>{
 let run=executeEndTurn(initialCombatantSnapshot([burning,{...enemy,actionsRemaining:0} as Combatant]),endTurnRequest('burn','hero'),{...own,round:1,turnOwnerId:'hero'} as never,0,{next:()=>.4});
 for(let n=0;run.snapshot.pending&&n<3;n++){const prompt=pendingCombatPrompt(run.snapshot)!;run=resumeEndTurn(run.snapshot,combatPromptDecision(prompt,accept?prompt.choices.find(c=>c.actionId===ROSE)!.id:null),{...own,round:1,turnOwnerId:'hero'} as never,run.snapshot.revision,{next:()=>.4});}
 return run.snapshot.state.find(c=>c.id==='hero')!;
};
const stillUp=boundary(true),down=boundary(false);
assert.ok(stillUp.currentHp>=7);assert.equal(stillUp.consumables![0].usedThisSession,1);
assert.equal(stillUp.conditions.find(c=>c.name==='Enfeebled')?.durationRounds,1,'lasts through the next turn');
assert.equal(down.currentHp,0);assert.equal(down.consumables![0].usedThisSession,0);
// The scale's marker counts only beside its own spent talisman.
const swimmer=wearing({...hero,skillRanks:{athletics:2}} as Combatant,SCALE);
const swam=dispatchCombatAction(initialCombatantSnapshot([swimmer]),activateAffixedRequest('swim','hero','talisman'),0,own,{next:()=>.5});
const wet=swam.snapshot.state[0],mark=wet.conditions.find(c=>c.sourceId===SCALE)!;
assert.ok(activeArmorTalismanMarker(wet,mark));
assert.equal(activeArmorTalismanMarker({...wet,consumables:swimmer.consumables},mark),false);
assert.equal(dispatchCombatAction(swam.snapshot,activateAffixedRequest('again','hero','talisman'),swam.snapshot.revision,own,{next:()=>.5}).snapshot.state[0].actionsRemaining,wet.actionsRemaining,'one dose, one use');
console.log('Armor talismans: Guardian Rose beside Shield Block and Orc Ferocity, Dragon Turtle Scale marker passed.');
