import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {reviewedAncestrySaveModifiers} from '../src/lib/ancestrySaveRules';
import {ancestryStealthActionModifiers} from '../src/lib/ancestryCombatPassives';
import {carriedIlluminationLights,projectAttachedLights,brightsoulCounteractProof} from '../src/lib/rules/integration/illumination';
import {planRayLightCounteract,settleRayLightCounteract} from '../src/lib/rules/integration/lightCounteract';
export function runBrightsoulCases(bright:Combatant){
assert.equal(reviewedAncestrySaveModifiers(bright,'reflex',['light'])[0]?.value,1);
assert.equal(reviewedAncestrySaveModifiers(bright,'fortitude',[],[],['blinded'])[0]?.value,1);
assert.equal(reviewedAncestrySaveModifiers(bright,'will',['light'],[],['dazzled']).length,1);
assert.equal(reviewedAncestrySaveModifiers(bright,'reflex',['fire']).length,0);
assert.equal(ancestryStealthActionModifiers(bright,'hide')[0]?.value,-2);
assert.equal(ancestryStealthActionModifiers(bright,'sneak')[0]?.value,-2);
assert.equal(ancestryStealthActionModifiers(bright,'initiative').length,0);
assert.equal(ancestryStealthActionModifiers({...bright,feats:[]},'hide').length,0);

 const actor:Combatant={...bright,id:'naari-glow',x:2,y:2,level:1,playerAttributes:{str:0,dex:0,con:0,int:0,wis:0,cha:2},spellcasters:[],conditions:[],defeated:false};
 const lights=carriedIlluminationLights([actor]);
 assert.equal(lights.length,1);
 assert.deepEqual([lights[0].brightRadiusFt,lights[0].dimRadiusFt,lights[0].magical],[20,40,true]);
 assert.deepEqual(brightsoulCounteractProof(actor),{rank:1,dc:15});
 assert.equal(carriedIlluminationLights([{...actor,level:7}])[0].brightRadiusFt,60);
 assert.equal(carriedIlluminationLights([{...actor,x:8}])[0].x,8);
 assert.equal(carriedIlluminationLights([{...actor,feats:[]}]).length,0);
 assert.equal(carriedIlluminationLights([{...actor,playerHeritage:'Versatile Human'}]).length,0);
 assert.equal(projectAttachedLights(lights,[actor]).length,0,'derived lights are replaced, not copied');
 const foe:Combatant={...actor,id:'ray-caster',side:'enemy',x:1,y:2,feats:[]};
 const targets=planRayLightCounteract([foe,actor],foe,actor,lights,new Map());
 assert.equal(targets.length,1);
 assert.equal(targets[0].brightsoul,true);
 const failure=settleRayLightCounteract([foe,actor],targets,1,0,()=>1);
 assert.equal(carriedIlluminationLights(failure.state).length,1);
 for(const delay of [1,4]){
  const outcome=settleRayLightCounteract([foe,actor],targets,1,20,sides=>sides===4?delay:20);
  const suppressed=outcome.state.find(c=>c.id===actor.id)!;
  assert.equal(carriedIlluminationLights(outcome.state).length,0);
  assert.equal(suppressed.conditions[0].durationRounds,delay);
  assert.equal(carriedIlluminationLights([{...suppressed,conditions:[]}]).length,1);
 }
}
