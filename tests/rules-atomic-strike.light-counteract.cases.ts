import assert from 'node:assert/strict';
import {spellHero,saveEnemy,spellGeometry,directCaster} from './rules-atomic-strike.spell-transactions.cases';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {compiledEffectSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {illuminationCondition,LIGHT_SOURCE,TORCH_SOURCE} from '../src/lib/rules/integration/illumination';

const spell=resolveSpellEntry('Chilling Darkness',3,'divine',5);
const caster={...spellHero,level:5,heroPoints:0,spellcasters:[{...directCaster,tradition:'divine' as const,slotsMax:{3:1},slotsUsed:{},spells:[spell]}]};
const owned=illuminationCondition({sourceId:LIGHT_SOURCE,ownerId:'source-caster',brightRadiusFt:20,dimRadiusFt:40,magical:true,untilDailyPreparations:true,counteract:{rank:3,dc:18}},'reviewed-light');
const torch=illuminationCondition({sourceId:TORCH_SOURCE,ownerId:'torch-owner',brightRadiusFt:20,dimRadiusFt:40,magical:false,heldHands:1},'mundane-torch',3600);
const target={...saveEnemy,currentHp:100,maxHp:100,tempHp:0,traits:[],conditions:[owned,torch],resistances:[],weaknesses:[],immunities:[]};
const initial=initialCombatantSnapshot([caster,target]);
const option=buildCastOptions(caster).find(o=>o.spell.name===spell.name)!;
const selection={actorId:caster.id,optionKey:option.key,rank:3,actionCost:2 as const};
const g={...spellGeometry,lightSources:[]};
for(const success of [true,false]){
 const request=compiledEffectSpellRequest('ray-light:'+success,selection,target.id);
 assert.ok(previewCompiledEffectSpell(initial,request,g).allowed);
 // A natural 1 misses the creature. Counteraction still checks the ray.
 // Natural 20 succeeds against rank 3; natural 1 cannot counteract it.
 let draws=0;
 const result=executeCompiledEffectSpell(initial,request,0,g,{next:()=>++draws===1?.01:success?.99:.01});
 assert.equal(result.status,'completed',JSON.stringify(result));
 const after=result.snapshot.state.find(a=>a.id===target.id)!;
 assert.equal(draws,2);assert.equal(after.currentHp,100);
 assert.equal(after.conditions.some(c=>c.applicationId==='reviewed-light'),!success);
 assert.ok(after.conditions.some(c=>c.applicationId==='mundane-torch'));
 assert.equal(result.snapshot.state.find(a=>a.id===caster.id)?.actionsRemaining,1);
 assert.equal(result.snapshot.state.find(a=>a.id===caster.id)?.spellcasters?.[0].slotsUsed[3],1);
 assert.ok(result.snapshot.receipts.at(-1)?.events.some(e=>e.type==='check.degree'&&e.data.kind==='counteract'&&e.data.counteracted===success));
}
const mundane=initialCombatantSnapshot([caster,{...target,conditions:[torch]}]);
const request=compiledEffectSpellRequest('ray-mundane',selection,target.id);
let rolls=0;
const result=executeCompiledEffectSpell(mundane,request,0,g,{next:()=>{rolls++;return .01;}});
assert.equal(result.status,'completed',JSON.stringify(result));assert.equal(rolls,1);
assert.ok(result.snapshot.state.find(a=>a.id===target.id)?.conditions.some(c=>c.applicationId==='mundane-torch'));
const legacy=initialCombatantSnapshot([caster,{...target,conditions:[{...owned,illumination:{...owned.illumination!,counteract:undefined}}]}]);
assert.equal(previewCompiledEffectSpell(legacy,request,g).allowed,false);
