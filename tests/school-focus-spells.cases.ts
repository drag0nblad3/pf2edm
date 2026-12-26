// Arcane school focus spells that carry, hold or shelter a creature (scripts/primitive-spell-own-moves.mjs).
import assert from 'node:assert/strict';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {encounterHideShelter} from '../src/lib/rules/integration/combatHide';
import {escapeChoices} from '../src/lib/rules/integration/conditionRecoveryActions';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import type {Combatant} from '../src/types/pf2e';

const caster=(name:string,level=1):Combatant=>{const spell=resolveSpellEntry(name,Math.ceil(level/2),'focus',level,true);
 return {...spellHero,level,heroPoints:0,actionsRemaining:3,conditions:[],focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],spellcasters:[{...directCaster,tradition:'arcane',spells:[]}]};};
const run=(state:readonly Combatant[],targetId:string,choice:string|undefined,die:number,key?:string)=>{
 const me=state.find(c=>c.id===spellHero.id)!,options=buildCastOptions(me),option=(key?options.find(o=>o.key.startsWith(key)):options.find(o=>o.kind==='focus'))!;
 assert.ok(option,'no option '+options.map(o=>o.key).join());assert.equal(option.spell.manualOnly,false);
 const start=initialCombatantSnapshot([...state]);
 return executeCompiledEffectSpell(start,compiledEffectSpellRequest('cast'+(key??''),{actorId:me.id,optionKey:option.key,rank:option.spell.rank,actionCost:option.spell.actions as 1|2,...(choice?{programChoice:choice}:{})},targetId),start.revision,spellGeometry,{next:()=>die});
};
const done=(r:ReturnType<typeof run>)=>{assert.equal(r.status,'completed',JSON.stringify('issues' in r?r.issues:r).slice(0,900));if(r.status!=='completed')throw Error();return r.snapshot;};
const of=(state:readonly Combatant[],id:string)=>state.find(c=>c.id===id)!;

// Friendly Push: a willing creature 10 feet, 20 at 4th rank, and again when Sustained.
for(const [level,squares] of [[1,2],[7,4]] as const){
 const me=caster('Friendly Push',level),ally:Combatant={...saveEnemy,id:'ally',side:'pc',x:me.x+3,y:me.y+2,currentHp:20,maxHp:20,conditions:[]};
 const first=done(run([me,ally],ally.id,'push-e',0));
 assert.equal(of(first.state,'ally').x-ally.x,squares);
 assert.equal(of(first.state,me.id).focusPointsCurrent,0);
 const later=first.state.map(c=>c.id===me.id?{...c,actionsRemaining:3}:c),again=done(run(later,ally.id,'push-s-5',0,'repeat:'));
 assert.equal(of(again.state,'ally').y-ally.y,1);
 assert.equal(of(again.state,me.id).actionsRemaining,2);
}
// Grasping Vine: grabbed by degree, carried off on a critical failure.
{
 const me=caster('Grasping Vine'),foe:Combatant={...saveEnemy,x:me.x+3,y:me.y+2,currentHp:20,maxHp:20,conditions:[],saves:{fortitude:0,reflex:0,will:0},level:1};
 const at=(die:number)=>of(done(run([me,foe],foe.id,'push-e',die)).state,foe.id),grab=(c:Combatant)=>c.conditions.find(x=>x.name==='Grabbed');
 const critical=at(0),dc=me.spellcasters![0].spellDC;
 assert.equal(critical.x-foe.x,2);assert.equal(grab(critical)?.spellDC,dc);
 const failure=at((dc-3)/20-.01);
 assert.equal(failure.x,foe.x);assert.ok(grab(failure));assert.equal(grab(failure)?.durationRounds,10);
 assert.ok(escapeChoices(failure,[me,failure],()=>dc).length,'it can Escape');
 const success=done(run([me,foe],foe.id,'push-e',dc/20-.01)),held=of(success.state,foe.id);
 assert.equal(grab(held)?.expiresAt,'end');assert.equal(grab(held)?.expiresOnId,me.id);
}
// Halcyon Mists: temporary Hit Points, and concealed until the target's next turn.
{
 const me=caster('Halcyon Mists',3),ally:Combatant={...saveEnemy,id:'ally',side:'pc',x:me.x+3,y:me.y+2,currentHp:20,maxHp:20,conditions:[]};
 const after=done(run([me,ally],ally.id,undefined,0)),kept=of(after.state,'ally');
 assert.equal(kept.tempHp,2);
 assert.equal(kept.conditions.find(c=>c.name==='Concealed')?.expiresOnId,'ally');
 const shelter=(c:Combatant)=>encounterHideShelter([c],c,spellGeometry)(foe).concealed,foe:Combatant={...saveEnemy,x:me.x+8,y:me.y,conditions:[]};
 assert.equal(shelter(kept),false,'obvious concealment is not enough to Hide');
}
console.log('School focus spells: Friendly Push, Grasping Vine and Halcyon Mists.');
