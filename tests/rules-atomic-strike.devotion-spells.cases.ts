import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {compiledEffectSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {primitiveSpellRow} from '../src/lib/rules/integration/primitiveSpellBinding';
import {liveCompiledModifiers} from '../src/lib/rules/integration/liveCompiledEffects';
const live=(c:Combatant,sel:string)=>liveCompiledModifiers(c,sel).reduce((n,m)=>n+m.value,0);

// Champion devotion spells run as native touch programs with the champion's devotion DC.
const champion=(spell:string):Combatant=>{
 const entry=resolveSpellEntry(spell,1,'focus',1,true);
 return {...spellHero,className:'Champion',level:1,heroPoints:0,tempHp:0,currentHp:5,saves:{fortitude:5,reflex:3,will:4},focusPointsCurrent:1,focusPointsMax:1,focusSpells:[entry],spellcasters:[],playerAttributes:{...(spellHero.playerAttributes??{}),cha:2} as Combatant['playerAttributes']};
};
const cast=(caster:Combatant,targetId:string,others:Combatant[],rng:()=>number,id:string)=>{
 const initial=initialCombatantSnapshot([caster,...others]),option=buildCastOptions(caster).find(o=>o.spell.isFocus)!;
 assert.ok(option,'devotion cast option');
 assert.ok(primitiveSpellRow(option.spell,caster,1),'native devotion row');
 const request=compiledEffectSpellRequest(id,{actorId:caster.id,optionKey:option.key,rank:1,actionCost:1},targetId);
 const preview=previewCompiledEffectSpell(initial,request,spellGeometry);assert.ok(preview.allowed,id+JSON.stringify(preview));
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:rng});
 assert.equal(result.status,'completed',JSON.stringify(result));if(result.status!=='completed')throw Error('Missing devotion receipt');
 return result.snapshot.state;
};
// Lay on Hands: an ally heals 6 and gains +2 status AC; yourself heals without the AC.
{
 const caster=champion('Lay on Hands');
 const ally={...saveEnemy,id:'loh-ally',side:'pc' as const,x:caster.x+1,y:caster.y,currentHp:1,maxHp:20,tempHp:0,traits:['humanoid'],conditions:[]};
 const [after,healed]=cast(caster,ally.id,[ally],()=>{throw Error('Fixed healing rolled');},'loh-ally');
 assert.equal(healed.currentHp,7);assert.equal(after.focusPointsCurrent,0);assert.equal(after.actionsRemaining,2);
 assert.equal(live(healed,'ac'),2);
 const [self]=cast(caster,caster.id,[],()=>{throw Error('Fixed healing rolled');},'loh-self');
 assert.equal(self.currentHp,11);assert.equal(live(self,'ac'),0);
}
// Lay on Hands vs undead: 1d6 vitality with a basic Fortitude save; failure adds -2 status AC.
{
 const caster=champion('Lay on Hands');
 const zombie={...saveEnemy,id:'loh-zombie',x:caster.x+1,y:caster.y,currentHp:30,maxHp:30,tempHp:0,traits:['undead','mindless'],voidHealing:true,conditions:[],resistances:[],weaknesses:[],immunities:[]};
 const state=cast(caster,zombie.id,[zombie],()=>.01,'loh-undead');
 const foe=state.find(c=>c.id===zombie.id)!;
 assert.ok(foe.currentHp<30);assert.equal(live(foe,'ac'),-2);
}
// Touch of the Void: a living foe takes void damage; yourself (undead) gains +2 status damage.
{
 const caster=champion('Touch of the Void');
 const foe={...saveEnemy,id:'tov-foe',x:caster.x+1,y:caster.y,currentHp:30,maxHp:30,tempHp:0,traits:['humanoid'],conditions:[],resistances:[],weaknesses:[],immunities:[]};
 const state=cast(caster,foe.id,[foe],()=>.01,'tov-living');
 const hit=state.find(c=>c.id===foe.id)!;
 assert.ok(hit.currentHp<30);assert.equal(live(hit,'ac'),-2);
}
{
 const caster={...champion('Touch of the Void'),traits:['undead'],voidHealing:true};
 const [self]=cast(caster,caster.id,[],()=>{throw Error('Fixed healing rolled');},'tov-self');
 assert.equal(self.currentHp,11);assert.equal(live(self,'damage'),2);assert.equal(live(self,'ac'),0);
}
console.log('Champion devotion spells: Lay on Hands and Touch of the Void heal, damage and riders natively.');
