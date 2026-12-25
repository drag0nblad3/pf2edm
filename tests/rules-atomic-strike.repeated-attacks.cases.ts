import assert from 'node:assert/strict';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {tickConditionDurations} from '../src/lib/rules/combat/conditionState';
import {spellActionTraits} from '../src/lib/rules/integration/spellDisruption';
import type {Combatant} from '../src/types/pf2e';

/** Spells whose attack is made again on later turns, played from the cast to
 * their end: by an action of their own, or by the first Sustain of a turn. */
const setup=(name:string,rank:number,tradition:'arcane'|'divine'|'occult',ac=16)=>{
 const level=rank*2-1||1,spell=resolveSpellEntry(name,rank,tradition,level);
 const caster:Combatant={...spellHero,level,heroPoints:0,actionsRemaining:3,attacksThisTurn:0,conditions:[],spellcasters:[{...directCaster,tradition,attackBonus:10,slotsMax:{[rank]:1},slotsUsed:{},spells:[spell]}]};
 const foe:Combatant={...saveEnemy,ac,currentHp:300,maxHp:300,resistances:[],weaknesses:[],immunities:[],conditions:[]};
 return {caster,foe};
};
const play=(state:readonly Combatant[],id:string,kind:'cast'|'repeat',rank:number,die:number)=>{
 const option=buildCastOptions(state[0]).find(o=>kind==='repeat'?o.kind==='repeat':o.kind!=='repeat');
 if(!option)return;
 let first=true;
 const result=executeCompiledEffectSpell(initialCombatantSnapshot([...state]),compiledEffectSpellRequest(id,{actorId:state[0].id,optionKey:option.key,rank,actionCost:kind==='cast'?2:1},state[1].id),0,spellGeometry,{next:()=>first?(first=false,die):0});
 assert.equal(result.status,'completed',JSON.stringify(result).slice(0,900));
 return result.status==='completed'?[...result.snapshot.state] as Combatant[]:undefined;
};
const nextTurn=(state:Combatant[])=>{
 const id=state[0].id,ended=tickConditionDurations(state,[id],'end').combatants;
 return tickConditionDurations(ended,[id],'start').combatants.map(c=>c.id===id?{...c,actionsRemaining:3,attacksThisTurn:0}:c);
};
const HIT=.6,CRIT=.95;

for(const [name,tradition,perDie,traits,critical] of [
 ['Camel Spit','arcane',1,['acid','attack','concentrate'],{type:'acid',formula:'2'}],
 ['Biting Words','occult',2,['attack','concentrate','linguistic'],undefined]
] as const){
 const {caster,foe}=setup(name,2,tradition);
 let state=play([caster,foe],name+'-cast','cast',2,HIT)!;
 // Every die shows 1: 2d6 for Camel Spit at rank 2, 4d6 for Biting Words.
 assert.equal(state[1].currentHp,300-2*perDie);
 assert.equal(state[1].conditions.some(c=>c.name==='Dazzled'),name==='Camel Spit');
 assert.equal(state[0].actionsRemaining,1);assert.equal(state[0].spellcasters![0].slotsUsed[2],1);
 assert.equal(buildCastOptions(state[0]).some(o=>o.kind==='repeat'),false,'not again on the turn of the cast');
 state=nextTurn(state);
 const option=buildCastOptions(state[0]).find(o=>o.kind==='repeat')!;
 assert.deepEqual([...spellActionTraits(option.spell)].sort(),[...traits]);
 state=play(state,name+'-second','repeat',2,CRIT)!;
 assert.equal(state[1].currentHp,300-6*perDie,'a critical hit doubles');
 assert.deepEqual(state[1].conditions.filter(c=>c.name==='Persistent Damage').map(c=>({type:c.damageType,formula:c.damageFormula})),critical?[critical]:[]);
 assert.equal(state[0].actionsRemaining,2);assert.equal(state[0].attacksThisTurn,1);assert.equal(state[0].spellcasters![0].slotsUsed[2],1);
 assert.equal(buildCastOptions(state[0]).some(o=>o.kind==='repeat'),false,'once on each turn');
 // A turn without the attack loses nothing.
 state=play(nextTurn(nextTurn(state)),name+'-third','repeat',2,0)!;
 assert.equal(state[1].currentHp,300-6*perDie,'a miss');
 assert.equal(state[0].conditions.some(c=>c.repeatCast),false,'the third attack ends the spell');
 // Unused, it lasts one minute.
 let idle=play([caster,foe],name+'-idle','cast',2,HIT)!;
 for(let turn=1;turn<10;turn++)idle=nextTurn(idle);
 assert.equal(buildCastOptions(idle[0]).some(o=>o.kind==='repeat'),true);
 assert.equal(nextTurn(idle)[0].conditions.some(c=>c.repeatCast),false);
}
{
 const {caster,foe}=setup('Spectral Blade',3,'divine',22);
 // A raised shield's circumstance bonus does not help against the blade.
 const shielded:Combatant={...foe,conditions:[{name:'Magic Shield'}]};
 for(const target of [foe,shielded]){
  const state=play([caster,target],'blade-'+target.conditions.length,'cast',3,.55)!;
  assert.equal(state[1].currentHp,297,'12 + 10 meets AC 22');
 }
 let state=play([caster,foe],'blade-cast','cast',3,.55)!;
 assert.equal(buildCastOptions(state[0]).some(o=>o.kind==='repeat'),false,'only on later turns');
 state=play(nextTurn(state),'blade-second','repeat',3,CRIT)!;
 assert.equal(state[1].currentHp,291);assert.equal(state[0].actionsRemaining,2);
 assert.equal(buildCastOptions(state[0]).some(o=>o.kind==='repeat'),false,'only the first Sustain of a turn');
 assert.equal(buildCastOptions(nextTurn(state)[0]).some(o=>o.kind==='repeat'),true);
 assert.equal(nextTurn(nextTurn(state))[0].conditions.some(c=>c.repeatCast),false,'it ends when it is not Sustained');
}
