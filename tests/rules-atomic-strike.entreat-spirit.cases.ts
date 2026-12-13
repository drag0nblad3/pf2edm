import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {hero,geometry as turnFixture} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {classifyImportedFeat,resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {initialCombatantSnapshot,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {entreatRequest,entreatSkillModifiers,entreatSaveModifiers} from '../src/lib/rules/integration/entreatSpirit';
import {advanceCombatOwnedEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import {resolveCombatSkillCheck,resolveEffectSave} from '../src/lib/rules/combat/statistics';

{
 const caster:Combatant={...hero,level:4,skills:{...hero.skills,religion:8},saves:{will:5,fortitude:5,reflex:5},sourceCharacterId:'emissary-sheet',feats:[{...classifyImportedFeat('Rivethun Emissary Dedication','Archetype',2),slot:'Free Archetype 2'}],focusPointsMax:1,focusPointsCurrent:1,
 focusSpells:[resolveSpellEntry('Entreat Spirit',2,'divine',4,true)],
 spellcasters:[{name:'Rivethun Emissary Dedication (Focus)',castingSource:'focus',archetypeDedicationSourceId:'feats:H8w717IWBRyg8ugO',tradition:'divine',ability:'wis',castingType:'prepared',proficiencyRank:2,attackBonus:8,spellDC:18,slotsMax:{},slotsUsed:{},spells:[],preparedCantrips:[],preparationAccess:'known'}],
 daily:{rivethunSpiritBond:{ownerId:'emissary-sheet',kind:'creature',targetId:'bonded-sheet',day:1,boundAtSeconds:600}}};
 const bonded:Combatant={...hero,id:'bonded-creature',sourceCharacterId:'bonded-sheet',x:1,y:1};
 const g={...turnFixture,strike:{...turnFixture.strike,nowSeconds:606}};
 const initial=initialCombatantSnapshot([caster,bonded]);
 const result=dispatchCombatAction(initial,entreatRequest('entreat-cast',caster.id,'religion'),0,g,{next:()=>.9});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 const buffed=result.snapshot.state.find(c=>c.id===caster.id)!;
 assert.equal(buffed.actionsRemaining,caster.actionsRemaining-1);
 assert.equal(buffed.focusPointsCurrent,0);
 assert.equal(entreatSkillModifiers(buffed,'religion')[0]?.value,1);
 assert.deepEqual(entreatSkillModifiers(buffed,'athletics'),[]);
 assert.equal(entreatSaveModifiers(buffed,['fear','emotion'])[0]?.value,1);
 assert.deepEqual(entreatSaveModifiers(buffed,['poison']),[]);
 assert.equal(resolveCombatSkillCheck(buffed,'religion').total,resolveCombatSkillCheck(caster,'religion').total+1);
 assert.equal(resolveEffectSave(buffed,'will',['fear']).total,resolveEffectSave(caster,'will',['fear']).total+1);
 let expired=buffed;
 for(let i=0;i<9;i++)expired=advanceCombatOwnedEffects(expired,{kind:'turn',actorId:caster.id,boundary:'start'});
 assert.equal(entreatSkillModifiers(expired,'religion')[0]?.value,1);
 expired=advanceCombatOwnedEffects(expired,{kind:'turn',actorId:caster.id,boundary:'start'});
 assert.deepEqual(entreatSkillModifiers(expired,'religion'),[]);
 const noBond=initialCombatantSnapshot([{...caster,daily:{}},bonded]);
 assert.equal(dispatchCombatAction(noBond,entreatRequest('invalid-entreat',caster.id,'religion'),0,g,{next:()=>.9}).snapshot.revision,0);
}
