import assert from 'node:assert/strict';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {lookupCompendiumSpell,spellFromCompendium} from '../src/lib/pf2eRulesCompendium';
import {heightenSpell} from '../src/lib/spellcasting';
import {resolveSpellSaveOutcome} from '../src/lib/rules/integration/spellSaveOutcomes';
import {resolveCastVariant,validateCastVariants} from '../src/lib/rules/integration/spellCastVariants';
import {settleRadialForcedMovement} from '../src/lib/rules/combat/legacyBoardMovement';
import type {Combatant,SpellEntry} from '../src/types/pf2e';
const context={casterId:'caster',targetId:'target',casterLevel:20};
 {
   const get=(name:string,rank:number,cost:1|2|3)=>{
     const sp=heightenSpell(resolveSpellEntry(name,1,'arcane',1),rank);
     const selected=resolveCastVariant(sp,cost,rank*2);
     assert.ok(selected.ok);
     return selected.spell;
   };
   for(let rank=1;rank<=10;rank++){
     const one=get('Concordant Choir',rank,1),two=get('Concordant Choir',rank,2),three=get('Concordant Choir',rank,3);
     assert.equal(one.damageFormula,rank+'d4');
     assert.equal(two.damageFormula,(rank*2)+'d4');
     assert.equal(three.damageFormula,(rank*2)+'d4');
     assert.equal(one.traits?.includes('manipulate'),false);
     assert.equal(two.traits?.includes('manipulate'),true);
     assert.equal(three.areaRadiusFt,30);
     const ram=get('Kinetic Ram',rank,2);
     assert.equal(ram.damageFormula,'1d6');
     assert.equal(resolveSpellSaveOutcome(ram,'failure',[{amount:6,type:'bludgeoning'}],context).packets.length,0);
     const crit=resolveSpellSaveOutcome(ram,'criticalFailure',[{amount:6,type:'bludgeoning'}],context);
     assert.equal(crit.packets[0].amount,6);
     assert.deepEqual(crit.forcedMovement,{direction:'away',feet:40});
     assert.deepEqual(crit.conditions,[{name:'Prone'}]);
     const pull=get('Gravitational Pull',rank,3);
     assert.deepEqual(pull.targetCount,{min:1,max:5});
     assert.deepEqual(resolveSpellSaveOutcome(pull,'failure',[],context).forcedMovement,{direction:'toward',feet:10});
     assert.deepEqual(resolveSpellSaveOutcome(get('Gravitational Pull',rank,2),'failure',[],context).forcedMovement,{direction:'toward',feet:20});
   }
   const hit=lookupCompendiumSpell('Concordant Choir')!;
   const meta:Pick<SpellEntry,'id'|'name'|'rank'|'tradition'|'isFocus'|'isCantrip'|'isInnate'>={id:'choir',name:hit.n,rank:1,tradition:'divine'};
   for(const wrong of [{...hit,src:'Other source'},{...hit,rng:'60 feet'},{...hit,a:'2'},{...hit,t:['concentrate','fire']}]){
     const spell=spellFromCompendium(wrong,meta,1);
     assert.equal(spell.rankProfiles,undefined);
   }
   const choir=resolveSpellEntry('Concordant Choir',1,'divine',1);
   const bad=structuredClone(choir);
   bad.castVariants!.variants[0].traits=['concentrate','fire'];
   assert.ok(validateCastVariants(bad,1));
   const caster={id:'caster',x:1,y:2,zFt:0,size:'Medium',side:'pc',conditions:[],weapons:[]} as unknown as Combatant;
   const target={id:'target',x:5,y:2,zFt:0,size:'Medium',side:'enemy',conditions:[],weapons:[]} as unknown as Combatant;
   const pulled=settleRadialForcedMovement([caster,target],caster.id,target.id,{direction:'toward',feet:20},{gridWidth:8,gridHeight:8},new Map());
   assert.equal(pulled.status,'moved');
   assert.equal(pulled.state[1].x,2);
   assert.equal(pulled.distanceFt,15);
 }
