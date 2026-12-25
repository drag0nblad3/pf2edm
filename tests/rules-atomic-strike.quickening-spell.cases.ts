import assert from 'node:assert/strict';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {liveQuickenedActions,tickConditionDurations} from '../src/lib/rules/combat/conditionState';
import type {Combatant} from '../src/types/pf2e';

/** Loose Time's Arrow: up to six allies get an extra action to Step or Stride
 * until the end of the caster's next turn. */
const spell=resolveSpellEntry("Loose Time's Arrow",2,'arcane',3);
const caster:Combatant={...spellHero,level:3,actionsRemaining:3,conditions:[],spellcasters:[{...directCaster,slotsMax:{2:1},slotsUsed:{},spells:[spell]}]};
const allies=Array.from({length:6},(_,i):Combatant=>({...spellHero,id:'ally-'+i,sourceCharacterId:'ally-'+i,x:caster.x+1+i%2,y:caster.y+1+Math.floor(i/2),conditions:[],spellcasters:[]}));
const state=[caster,...allies,{...saveEnemy,conditions:[]}],option=buildCastOptions(caster)[0];
assert.equal(option.spell.manualOnly,false);assert.deepEqual(option.spell.targetCount,{min:1,max:6});
const cast=(ids:string[])=>executeCompiledEffectSpell(initialCombatantSnapshot(state),compiledEffectSpellRequest('arrow-'+ids.length,{actorId:caster.id,optionKey:option.key,rank:2,actionCost:2},ids),0,spellGeometry,{next:()=>.5});
const result=cast([caster.id,...allies.slice(0,5).map(a=>a.id)]);
assert.equal(result.status,'completed',JSON.stringify(result).slice(0,900));if(result.status!=='completed')throw Error('Missing haste');
const after=result.snapshot.state as Combatant[],hasted=(c:Combatant)=>c.conditions.find(x=>x.name==='Quickened');
assert.deepEqual(after.map(c=>!!hasted(c)),[true,true,true,true,true,true,false,false]);
assert.deepEqual(hasted(after[1])?.extraActions,['step','stride']);
assert.notEqual(cast(allies.map(a=>a.id).concat(caster.id)).status,'completed','seven are too many');
assert.notEqual(cast([saveEnemy.id]).status,'completed','not an enemy');
const tick=(s:Combatant[],at:'start'|'end')=>tickConditionDurations(s,[caster.id],at).combatants;
const next=tick(tick(after,'end'),'start');
assert.ok(hasted(next[1]),'through the caster\'s next turn');
assert.equal(hasted(tick(next,'end')[1]),undefined,'and no longer');
assert.deepEqual(liveQuickenedActions(next[1].conditions),['step','stride']);
