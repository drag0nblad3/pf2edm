import assert from 'node:assert/strict';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {compiledEffectSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {tickConditionDurations} from '../src/lib/combatEngine';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';

import {resolveSpellEntry as resolvePrimitiveSpell} from '../src/lib/pf2eCompendium';
import {primitiveSpellRow} from '../src/lib/rules/integration/primitiveSpellBinding';
import {buildSpellTargetingPreview} from '../src/lib/rules/integration/combatTargetingPreview';
// A familiar carries a touch cast without replacing the caster or granting a second turn.
for(const name of ['Heal','Harm'] as const){
 const spell=resolvePrimitiveSpell(name,1,'divine',1);
 const caster={...spellHero,level:1,heroPoints:0,className:'Cleric',spellcasters:[{...directCaster,tradition:'divine' as const,spellDC:19,slotsMax:{1:1},slotsUsed:{},spells:[spell]}]};
 const target={...saveEnemy,id:'delivery-target',x:4,y:0,side:name==='Heal'?'pc' as const:'enemy' as const,traits:[],currentHp:20,maxHp:50,tempHp:0,resistances:[],weaknesses:[],immunities:[],hasReactiveStrike:false,reactionAvailable:false};
 const fam={...spellHero,id:'courier',size:'Tiny' as const,companionKind:'familiar' as const,masterCombatantId:caster.id,spellDelivery:true,actionsRemaining:0,speedFt:25,weapons:[],spellcasters:[],reactionAvailable:false};
 const initial=initialCombatantSnapshot([caster,target,fam]),option=buildCastOptions(caster).find(o=>o.spell.name===name)!;
 const ordinary=compiledEffectSpellRequest('deliver:'+name,{actorId:caster.id,optionKey:option.key,rank:1,actionCost:1},target.id);
 const request={...ordinary,choices:{...ordinary.choices,deliveryId:fam.id}};
 const previewTargets=buildSpellTargetingPreview({activeCombatant:caster,combatants:[caster,target,fam],
   encounter:spellGeometry.encounter,tileMap:spellGeometry.tileMap,reachSpellActive:false,spellHoverTile:null,
   pendingSpellCast:{spell:option.spell,actionCost:1,deliveryId:fam.id}});
 assert.equal(previewTargets.courier?.id,fam.id);
 assert.deepEqual(previewTargets.validTargets.map(t=>t.id),[target.id]);
 const blocked=new Map(spellGeometry.tileMap);
 blocked.set('2,0',{x:2,y:0,terrain:'wall'});
 assert.equal(previewCompiledEffectSpell(initial,request,{...spellGeometry,tileMap:blocked}).allowed,false);
 assert.equal(previewCompiledEffectSpell(initial,ordinary,spellGeometry).allowed,false);
 const preview=previewCompiledEffectSpell(initial,request,spellGeometry);
 assert.ok(preview.allowed,JSON.stringify(preview).slice(0,400));
 const result=executeCompiledEffectSpell(initial,request,0,spellGeometry,{next:()=>.01});
 assert.equal(result.status,'completed',JSON.stringify(result).slice(0,400));
 const [paid,recipient,moved]=result.snapshot.state;
 assert.equal(paid.actionsRemaining,caster.actionsRemaining-1);
 assert.equal(paid.spellcasters?.[0].slotsUsed[1],1);
 assert.equal(recipient.currentHp,name==='Heal'?21:18);
 assert.equal(moved.x,target.x);
 assert.equal(moved.commandedThisTurn,true);
 assert.equal(moved.actionsRemaining,0);
 for(const invalid of [{...fam,x:1},{...fam,spellDelivery:false},{...fam,matureFreeActionUsed:true},{...fam,speedFt:10}]){
  assert.equal(previewCompiledEffectSpell(initialCombatantSnapshot([caster,target,invalid]),request,spellGeometry).allowed,false);
 }
}
