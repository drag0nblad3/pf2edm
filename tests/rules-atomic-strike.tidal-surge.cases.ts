import assert from 'node:assert/strict';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {primitiveCastChoices} from '../src/lib/compendium/primitiveSpellDisplay';
import {compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import type {Combatant,GridTile} from '../src/types/pf2e';

/** Tidal Surge carries a creature that fails its save up to 10 feet over ground
 * and up to 20 feet through water, where the caster points. */
const spell=resolveSpellEntry('Tidal Surge',1,'focus',1,true);
const caster:Combatant={...spellHero,level:1,heroPoints:0,actionsRemaining:3,conditions:[],focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],spellcasters:[{...directCaster,tradition:'divine',spells:[]}]};
const option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
assert.equal(option.spell.manualOnly,false);assert.equal(option.spell.actions,1);
assert.ok(primitiveCastChoices(option.spell)?.some(c=>c.key==='push-n-5'));
const foe:Combatant={...saveEnemy,x:caster.x+2,y:caster.y+2,currentHp:20,maxHp:20,conditions:[]};
const pond=(xs:readonly number[]):Map<string,GridTile>=>new Map([...spellGeometry.tileMap,...xs.map((x):[string,GridTile]=>[x+','+foe.y,{x,y:foe.y,terrain:'water'}])]);
const cast=(programChoice:string,die:number,water:readonly number[]=[])=>{
 const result=executeCompiledEffectSpell(initialCombatantSnapshot([caster,foe]),compiledEffectSpellRequest('surge',{actorId:caster.id,optionKey:option.key,rank:1,actionCost:1,programChoice},foe.id),0,{...spellGeometry,tileMap:pond(water)},{next:()=>die});
 assert.equal(result.status,'completed',JSON.stringify('issues' in result?result.issues:result).slice(0,900));
 if(result.status!=='completed')throw Error('Missing wave');
 const [after,target]=result.snapshot.state;
 assert.equal(after.focusPointsCurrent,0);assert.equal(after.actionsRemaining,2);assert.equal(target.currentHp,20);
 return [target.x-foe.x,target.y-foe.y];
};
const near=[0,1,2,3,4,5].map(i=>foe.x+i);
assert.deepEqual(cast('push-e',0),[2,0],'10 feet over ground');
assert.deepEqual(cast('push-e-5',0),[1,0],'or less');
assert.deepEqual(cast('push-w',0),[-2,0],'in any direction');
assert.deepEqual(cast('push-e',.99),[0,0],'a success avoids it');
assert.deepEqual(cast('no-push',0),[0,0]);
assert.deepEqual(cast('push-e',0,near),[4,0],'20 feet through water');
assert.deepEqual(cast('push-e-15',0,near),[3,0]);
assert.deepEqual(cast('push-e',0,near.slice(0,4)),[3,0],'only as far as the water goes');
assert.deepEqual(cast('push-e',0,near.slice(0,2)),[2,0],'10 feet out of a small pool');
assert.deepEqual(cast('push-e',0,near.slice(1)),[2,0],'standing on the shore');
