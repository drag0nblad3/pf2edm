import assert from 'node:assert/strict';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {compiledAreaSpellRequest,compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {applyCombatDamage} from '../src/lib/rules/integration/combatDamage';
import {attackMisfortune,spendAttackMisfortune} from '../src/lib/rules/combat/attackMisfortune';
import {getEnemyKnowledge} from '../src/lib/rules/combat/enemyDeduction';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';
import type {Combatant} from '../src/types/pf2e';

const tough={currentHp:300,maxHp:300,resistances:[],weaknesses:[],immunities:[],conditions:[]};
const foe:Combatant={...saveEnemy,...tough};

// 1. Liberating Command (R1 occult-only): grants immediate reaction Escape when held.
{
 const spell=resolveSpellEntry('Liberating Command',1,'occult',1);
 assert.equal(spell.manualOnly,false);
 const caster:Combatant={...spellHero,level:1,actionsRemaining:3,conditions:[],spellcasters:[{...directCaster,tradition:'occult',slotsMax:{1:2},slotsUsed:{},spells:[spell]}]};
 const ally:Combatant={...spellHero,id:'ally',name:'Held Ally',x:caster.x+2,y:caster.y,reactionAvailable:true,skills:{...spellHero.skills,athletics:15,acrobatics:10},
  conditions:[{name:'Grabbed',sourceId:foe.id,spellDC:15}]};
 const option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 const res=executeCompiledEffectSpell(initialCombatantSnapshot([caster,ally,foe]),
  compiledEffectSpellRequest('lib-cmd',{actorId:caster.id,optionKey:option.key,rank:1,actionCost:1},ally.id),0,spellGeometry,{next:()=>0.9});
 assert.equal(res.status,'completed');
 const after=res.snapshot.state as Combatant[];
 assert.equal(after[0].actionsRemaining,2,'1 action spent');
 assert.equal(after[0].spellcasters![0].slotsUsed[1],1,'rank 1 slot spent');
 assert.equal(after[1].reactionAvailable,false,'ally spent reaction');
 assert.equal(after[1].conditions.some(c=>c.name==='Grabbed'),false,'ally escaped Grabbed');
 // Without an available reaction, the ally stays Grabbed and keeps 0 reactions.
 const noReact={...ally,reactionAvailable:false};
 const res2=executeCompiledEffectSpell(initialCombatantSnapshot([caster,noReact,foe]),
  compiledEffectSpellRequest('lib-cmd-2',{actorId:caster.id,optionKey:option.key,rank:1,actionCost:1},noReact.id),0,spellGeometry,{next:()=>0.9});
 assert.equal(res2.status,'completed');
 assert.equal((res2.snapshot.state as Combatant[])[1].conditions.some(c=>c.name==='Grabbed'),true,'stays grabbed without reaction');
}

// 2. Ill Omen (R1 occult-only): Will save; 1-use misfortune on fail, persistent misfortune on crit fail.
{
 const spell=resolveSpellEntry('Ill Omen',1,'occult',1);
 assert.equal(spell.manualOnly,false);
 const caster:Combatant={...spellHero,level:1,actionsRemaining:3,conditions:[],spellcasters:[{...directCaster,tradition:'occult',spellDC:22,slotsMax:{1:2},slotsUsed:{},spells:[spell]}]};
 const option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 // Roll 14 -> failure (1-use misfortune)
 const failRes=executeCompiledEffectSpell(initialCombatantSnapshot([caster,foe]),
  compiledEffectSpellRequest('ill-omen-fail',{actorId:caster.id,optionKey:option.key,rank:1,actionCost:2},foe.id),0,spellGeometry,{next:()=>0.65});
 assert.equal(failRes.status,'completed');
 const failedTarget=(failRes.snapshot.state as Combatant[])[1];
 assert.ok(attackMisfortune(failedTarget),'failure applies misfortune');
 assert.equal(attackMisfortune(failedTarget)?.attackMisfortune?.persistent,undefined,'failure misfortune is single-use');
 assert.equal(attackMisfortune(spendAttackMisfortune(failedTarget)),undefined,'single-use misfortune consumed on first attack');
 // Roll 1 -> critical failure (persistent misfortune)
 const critRes=executeCompiledEffectSpell(initialCombatantSnapshot([caster,foe]),
  compiledEffectSpellRequest('ill-omen-crit',{actorId:caster.id,optionKey:option.key,rank:1,actionCost:2},foe.id),0,spellGeometry,{next:()=>0});
 assert.equal(critRes.status,'completed');
 const critTarget=(critRes.snapshot.state as Combatant[])[1];
 assert.equal(attackMisfortune(critTarget)?.attackMisfortune?.persistent,true,'crit failure misfortune persists');
 assert.ok(attackMisfortune(spendAttackMisfortune(critTarget)),'persistent misfortune remains after first attack');
}

// 3. Hypercognition (R3 occult-only): up to 6 subordinate Recall Knowledge checks on visible foes.
{
 const spell=resolveSpellEntry('Hypercognition',3,'occult',5);
 assert.equal(spell.manualOnly,false);
 const caster:Combatant={...spellHero,level:5,actionsRemaining:3,conditions:[],skills:{...spellHero.skills,arcana:18,nature:18,occultism:18,religion:18,society:18},
  spellcasters:[{...directCaster,tradition:'occult',slotsMax:{3:1},slotsUsed:{},spells:[spell]}]};
 const foe1:Combatant={...foe,id:'rk-foe-1',name:'Foe One',x:caster.x+2,y:caster.y};
 const foe2:Combatant={...foe,id:'rk-foe-2',name:'Foe Two',x:caster.x+3,y:caster.y};
 const option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 const res=executeCompiledEffectSpell(initialCombatantSnapshot([caster,foe1,foe2]),
  compiledEffectSpellRequest('hypercog',{actorId:caster.id,optionKey:option.key,rank:3,actionCost:1},caster.id),0,spellGeometry,{next:()=>0.9});
 assert.equal(res.status,'completed');
 const after=res.snapshot.state as Combatant[];
 assert.equal(after[0].actionsRemaining,2,'1 action spent');
 assert.ok(getEnemyKnowledge(after[1]).recalledFacts.length>0,'recalled facts on first enemy');
 assert.ok(getEnemyKnowledge(after[2]).recalledFacts.length>0,'recalled facts on second enemy');
}

// 4. Jealous Hex (F1 Sorcerer Hag — occult): Will save curse matching target's highest attribute.
{
 const spell=resolveSpellEntry('Jealous Hex',1,'focus',1,true);
 assert.equal(spell.manualOnly,false);
 const caster:Combatant={...spellHero,level:1,actionsRemaining:3,focusPointsCurrent:2,focusPointsMax:2,focusSpells:[spell],conditions:[],spellcasters:[{...directCaster,tradition:'occult',spellDC:22,spells:[]}]};
 const option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 const dexFoe:Combatant={...foe,id:'dex-foe',playerAttributes:{str:1,dex:5,con:2,int:0,wis:1,cha:0}};
 const res=executeCompiledEffectSpell(initialCombatantSnapshot([caster,dexFoe]),
  compiledEffectSpellRequest('jealous',{actorId:caster.id,optionKey:option.key,rank:1,actionCost:1},dexFoe.id),0,spellGeometry,{next:()=>0});
 assert.equal(res.status,'completed');
 const after=res.snapshot.state as Combatant[];
 assert.equal(after[0].focusPointsCurrent,1,'1 focus point spent');
 assert.equal(after[1].conditions.find(c=>c.name==='Clumsy')?.value,2,'crit fail applies Clumsy 2 for Dex-highest foe');
}

// 5. Malicious Shadow (F3 Witch — occult-usable hex): choice B/P/S melee spell attack + sustainRepeat.
{
 const spell=resolveSpellEntry('Malicious Shadow',3,'focus',5,true);
 assert.equal(spell.manualOnly,false);
 const caster:Combatant={...spellHero,level:5,actionsRemaining:3,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],conditions:[],spellcasters:[{...directCaster,tradition:'occult',attackBonus:20,spells:[]}]};
 const option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 const res=executeCompiledEffectSpell(initialCombatantSnapshot([caster,foe]),
  compiledEffectSpellRequest('malicious',{actorId:caster.id,optionKey:option.key,rank:3,actionCost:2,programChoice:'slashing'},foe.id),0,spellGeometry,{next:()=>0.6});
 assert.equal(res.status,'completed');
 const after=res.snapshot.state as Combatant[];
 assert.ok(after[1].currentHp<300,'dealt slashing spell attack damage');
 assert.ok(after[0].conditions.some(c=>c.repeatCast?.sourceId==='spells:vhMCd15ZwNJn0zen'),'sustained repeat attack registered');
}

// 6. Astral Rain (FC3 Psychic — occult): 5-ft square choice B/P basic Reflex + lingering entry terrain.
{
 const spell=resolveSpellEntry('Astral Rain',0,'occult',6);
 const caster:Combatant={...spellHero,className:'Psychic',playerSubclass:'The Tangible Dream',level:6,actionsRemaining:3,conditions:[],spellcasters:[{...directCaster,name:'Psychic',castingType:'spontaneous',tradition:'occult',spellDC:22,spells:[spell]}]};
 const target:Combatant={...foe,x:caster.x+2,y:caster.y};
 const option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 assert.equal(option.spell.manualOnly,false,'Astral Rain is automated for level-6 Tangible Dream Psychic');
 const req=compiledAreaSpellRequest('astral-rain',{actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2,programChoice:'piercing'},{x:target.x,y:target.y},[caster,target],option.spell,spellGeometry)!;
 const res=executeCompiledEffectSpell(initialCombatantSnapshot([caster,target]),req,0,spellGeometry,{next:()=>0});
 assert.equal(res.status,'completed');
 const after=res.snapshot.state as Combatant[];
 assert.ok(after[1].currentHp<300,'dealt piercing Reflex damage in 5-ft square');
 assert.ok((after[0].temporaryTerrain?.length??0)>0,'laid down Astral Rain entry zone');
}

// 7. Ghostly Shift (FC3 Psychic — occult): sustained resistance 2 to all damage except force.
{
 const spell=resolveSpellEntry('Ghostly Shift',0,'occult',6);
 const caster:Combatant={...spellHero,className:'Psychic',playerSubclass:'The Unbound Step',level:6,currentHp:100,maxHp:100,actionsRemaining:3,conditions:[],spellcasters:[{...directCaster,name:'Psychic',castingType:'spontaneous',tradition:'occult',spells:[spell]}]};
 const option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
 assert.equal(option.spell.manualOnly,false,'Ghostly Shift is automated for level-6 Unbound Step Psychic');
 const res=executeCompiledEffectSpell(initialCombatantSnapshot([caster,foe]),
  compiledEffectSpellRequest('ghostly',{actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:1},caster.id),0,spellGeometry,{next:()=>0.5});
 assert.equal(res.status,'completed');
 const shifted=res.snapshot.state as Combatant[];
 const afterFire=applyCombatDamage(shifted,{targetId:caster.id,rawDamage:10,damageType:'fire',isCrit:false},foe.id,()=>1).state;
 assert.equal(afterFire[0].currentHp,92,'resisted 2 fire damage at rank 3');
 const afterForce=applyCombatDamage(shifted,{targetId:caster.id,rawDamage:10,damageType:'force',isCrit:false},foe.id,()=>1).state;
 assert.equal(afterForce[0].currentHp,90,'did not resist force damage');
}

// 8. Aberrant Whispers (F3 Sorcerer Aberrant — occult), 9. With Friends like These (R2 occult-only), 10. Songbird's Call (F4 Bard — occult): compiled IR spells play natively.
{
 const whispers=resolveSpellEntry('Aberrant Whispers',3,'focus',5,true);
 assert.equal(whispers.manualOnly,false,'Aberrant Whispers is automated');
 const friends=resolveSpellEntry('With Friends like These',2,'occult',3);
 assert.equal(friends.manualOnly,false,'With Friends like These is automated');
 const songbird=resolveSpellEntry("Songbird's Call",4,'focus',7,true);
 assert.equal(songbird.manualOnly,false,"Songbird's Call is automated");
 // Play With Friends like These on two targets.
 const caster:Combatant={...spellHero,level:3,actionsRemaining:3,conditions:[],spellcasters:[{...directCaster,tradition:'occult',spellDC:22,slotsMax:{2:1},slotsUsed:{},spells:[friends]}]};
 const foeA:Combatant={...foe,id:'wf-a',x:caster.x+2,y:caster.y};
 const foeB:Combatant={...foe,id:'wf-b',x:caster.x+3,y:caster.y};
 const option=buildCastOptions(caster).find(o=>o.spell.name===friends.name)!;
 const res=executeCompiledEffectSpell(initialCombatantSnapshot([caster,foeA,foeB]),
  compiledEffectSpellRequest('with-friends',{actorId:caster.id,optionKey:option.key,rank:2,actionCost:2},[foeA.id,foeB.id]),0,spellGeometry,{next:()=>0.25});
 assert.equal(res.status,'completed');
 const after=res.snapshot.state as Combatant[];
 assert.equal(after[1].conditions.find(c=>c.name==='Sickened')?.value,2,'target A sickened 2 on failure');
 assert.equal(after[2].conditions.find(c=>c.name==='Sickened')?.value,2,'target B sickened 2 on failure');
}
