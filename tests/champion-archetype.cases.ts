import assert from 'node:assert/strict';
import type {CharacterSheet} from '../src/types/pf2e';
import {buildCharacterSheetFromDraft,createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {createdBlessingOptions,championArmamentDailyOptions,settleChampionArmamentDaily} from '../src/lib/campaigns/championBlessingAdvancement';
import {acquireAdvancementFeat,advancementFeatSlots} from '../src/lib/advancementFeatChoices';
import {advancementParameterOptions} from '../src/lib/advancementFeatParameters';
import {createdCasterClassFeatOptions} from '../src/lib/archetypeBasicClassFeats';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {blessedArmamentCritical,blessedSwiftnessSpeed,ownsBlessedShield} from '../src/lib/rules/progression/champion';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {dispatchCombatAction,initialCombatantSnapshot,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {pendingCombatPrompt} from '../src/lib/rules/integration/combatPrompt';
import {enemy,geometry,hero} from './rules-atomic-strike.core-reactions-checkpoints.cases';

const CAUSE={'Champion Dedication':{option:'Justice'}};
const made=(level:number,freeArchetypeFeats:string[],dedicationChoices:object=CAUSE)=>buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',level),name:'Warden',ancestryName:'Human',
 ancestryFreeBoosts:['str','cha'],backgroundFixedBoost:'str',backgroundFreeBoost:'cha',freeBoostsLvl1:['con','str','cha','dex'],freeArchetypeFeats,dedicationChoices} as never);
const TAKEN=['Champion Dedication','Devout Magic','Devout Blessing',"Champion's Reaction"];
const fielded=(pc:CharacterSheet)=>initializeCombatants([pc],{...geometry.encounter,gridWidth:12,gridHeight:12,terrainTiles:[],enemies:[],pcSpawns:[]},[]).find(c=>c.side==='pc')!;

// Devout Blessing: a character created with it picks a shield, their Speed or a weapon, and the blessing works.
{
 const blessed=(option:string)=>made(8,TAKEN,{...CAUSE,'Devout Blessing':{option}}),shield=blessed('Blessed Shield');
 assert.ok(ownsBlessedShield(shield)&&shield.shield!.hardness>5);
 assert.ok(['Blessed Shield','Blessed Swiftness','Blessed Armament: Longsword — Ghost Touch'].every(o=>createdBlessingOptions(shield).includes(o)));
 const swift=blessed('Blessed Swiftness');
 assert.deepEqual([swift.shield?.hardness,blessedSwiftnessSpeed(fielded(swift)),blessedSwiftnessSpeed(fielded(shield))],[5,5,0]);
 const armed=blessed('Blessed Armament: Longsword — Ghost Touch'),sword=armed.weapons.find(w=>w.name==='Longsword')!;
 assert.ok(sword.propertyRunes.some(r=>r.name==='Ghost Touch')&&blessedArmamentCritical(fielded(armed),sword.id));
 const daily=championArmamentDailyOptions(armed).find(o=>o.label==='Longsword — Fearsome')!,changed=settleChampionArmamentDaily(armed,daily.value)!;
 assert.deepEqual(changed.weapons.find(w=>w.id===sword.id)!.propertyRunes.filter(r=>r.grantedBy).map(r=>r.name),['Fearsome']);
 const without={...swift,feats:swift.feats.filter(f=>f.name!=='Devout Blessing')};
 assert.equal(blessedSwiftnessSpeed(fielded(without)),0,'the blessing goes with the feat');
}
// The same choice when a character reaches level 6.
{
 const pc=made(6,['Champion Dedication','Devout Magic']),feat=lookupCompendiumFeat('Devout Blessing')!;
 assert.ok(advancementParameterOptions(pc,feat)?.options.includes('Blessed Swiftness'));
 const slotIndex=(advancementFeatSlots(pc.className,pc.level,true)??[]).findIndex(s=>s.kind==='free-archetype');
 const took=acquireAdvancementFeat(pc,{slotIndex,sourceId:feat.sourceId!,extra:'Blessed Swiftness'},true);
 assert.ok(took.ok,JSON.stringify(took).slice(0,300));
 assert.equal(blessedSwiftnessSpeed(fielded(took.character)),5);
 assert.ok(!acquireAdvancementFeat(pc,{slotIndex,sourceId:feat.sourceId!,extra:'Blessed Nothing'},true).ok);
}
// Basic and Advanced Devotion offer champion feats; Champion Resiliency gives 3 Hit Points for each champion archetype feat.
{
 const pc=made(8,['Champion Dedication','Basic Devotion','Advanced Devotion','Devout Blessing']);
 for(const name of ['Basic Devotion','Advanced Devotion'])assert.ok(createdCasterClassFeatOptions(pc,pc.feats.find(f=>f.name===name)!,lookupCompendiumFeat(name)!).length>0,name);
 const priest=(feats:string[])=>buildCharacterSheetFromDraft({...createRecommendedDraft('Rogue',8),name:'Tough',ancestryName:'Human',ancestryFreeBoosts:['str','cha'],backgroundFixedBoost:'str',backgroundFreeBoost:'cha',
  freeBoostsLvl1:['con','str','cha','dex'],freeArchetypeFeats:feats,dedicationChoices:CAUSE} as never).maxHp;
 assert.deepEqual([priest(['Champion Dedication','Devout Magic','Champion Resiliency']),priest(['Champion Dedication','Devout Magic','Champion Resiliency','Devout Blessing'])].map(hp=>hp-priest(['Champion Dedication','Devout Magic'])),[9,12]);
}
// Champion's Reaction: the cause from the dedication answers a foe who hits an ally.
{
 const warden={...fielded(made(8,TAKEN)),id:'hero',x:2,y:2,zFt:0,reactionAvailable:true,shieldHeld:false},claw=enemy.weapons.find(w=>!w.isRanged)!;
 assert.deepEqual([warden.hasChampionsReaction,warden.championCause],[true,'justice']);
 const ally={...hero,id:'ally',name:'Ally',x:4,y:2,reactionAvailable:false,currentHp:60,maxHp:60},foe={...enemy,id:'e1',x:3,y:2,actionsRemaining:3,maxHp:200,currentHp:200};
 const strike={...geometry.strike,turnOwnerId:'e1',defensiveWindows:true,outcomeWindows:true};
 const s=initialCombatantSnapshot([warden,ally,foe] as never),hit=dispatchCombatAction(s,strikeRequest('hit','e1','ally',claw.id),0,{...geometry,strike},{next:()=>.9});
 assert.ok(pendingCombatPrompt(hit.snapshot)?.choices.some(c=>c.actionId==='reaction:champions-reaction'));
}
console.log('Champion archetype: Devout Blessing, Basic Devotion choices and the champion reaction passed.');
