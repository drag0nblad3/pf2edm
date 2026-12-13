import assert from 'node:assert/strict';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {buildCastOptions} from '../src/lib/spellcasting';
import {compiledEffectSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {directCaster,spellHero,saveEnemy,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';
import {resolveSpellEntry as resolvePrimitiveSpell} from '../src/lib/pf2eCompendium';
import {primitiveSpellRow} from '../src/lib/rules/integration/primitiveSpellBinding';

import {endTurnRequest,executeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import {nativePrimitiveLodgedProjectile,NATIVE_LODGED_PROJECTILE_CHANGE} from '../src/lib/rules/integration/nativePrimitiveLodgedProjectile';
import {WINTER_BOLT_SOURCE} from '../src/lib/rules/integration/lodgedProjectile';
import type {ActionDefinition} from '../src/lib/rules/core/contracts';
{
 const action:Omit<ActionDefinition,'effects'|'automation'>={id:'bolt',source:{id:WINTER_BOLT_SOURCE,kind:'spell',name:'Winter Bolt'},traits:{},target:{kind:'creature',min:1,max:1},costs:[]};
 const review={sourceId:WINTER_BOLT_SOURCE,sourceFingerprint:'0'.repeat(64),fullActionReview:'approved' as const,steps:[],action};
 const op={id:'bolt-hit',type:'condition.lodged-projectile',scope:'target' as const,requirements:[],data:{recipient:'recipient',degree:'criticalSuccess',trigger:'recipient-next-turn-end',removal:'paid-interact'},when:{effectId:'attack',outcomes:['criticalSuccess']}};
 const binding=nativePrimitiveLodgedProjectile(()=>undefined,()=>true).contract;
 assert.deepEqual(binding.bind(op,review,{castRank:3}),{ok:true,data:{recipient:'recipient',degree:'criticalSuccess',castRank:3}});
 assert.equal(binding.bind({...op,when:undefined},review,{castRank:3}).ok,false);
 assert.equal(binding.bind({...op,when:{effectId:'attack',outcomes:['success']}},review,{castRank:3}).ok,false);
 assert.equal(binding.bind(op,review,{castRank:0}).ok,false);
 assert.equal(binding.bind(op,{...review,sourceId:'other'},{castRank:3}).ok,false);
}
// Exercise acquired focus casting, exact action and focus payment, and the
// ordinary turn transaction's shared explosion on both sides of the board.
for(const rank of [1,3])for(const [natural,hit,critical] of [[1,false,false],[4,false,false],[12,true,false],[20,true,true]] as const){
 const spell=resolvePrimitiveSpell('Winter Bolt',1,'focus',2*rank-1,true);
 const caster={...spellHero,level:2*rank-1,heroPoints:0,focusPointsCurrent:1,focusPointsMax:1,focusSpells:[spell],spellcasters:[{...directCaster,tradition:'divine' as const,attackBonus:7,spells:[]}]};
 const target={...saveEnemy,x:3,y:0,ac:15,currentHp:100,maxHp:100,tempHp:0,conditions:[],traits:[],resistances:[],weaknesses:[],immunities:[]};
 const neighbor={...target,id:'bolt-adjacent-ally',side:'pc' as const,x:4,initiative:5};
 const distant={...target,id:'bolt-distant',x:7,initiative:1};
 const initial=initialCombatantSnapshot([caster,target,neighbor,distant]),option=buildCastOptions(caster).find(o=>o.spell.name==='Winter Bolt')!;
 assert.ok(option?.usable);
 assert.ok(primitiveSpellRow(option.spell,caster,2)?.nativeOnly);
 const request=compiledEffectSpellRequest('winter-bolt:'+rank+':'+natural,{actorId:caster.id,optionKey:option.key,rank,actionCost:2},target.id);
 const geometry={...spellGeometry,lightSources:[]};
 assert.ok(previewCompiledEffectSpell(initial,request,geometry).allowed);
 let draws=0;
 const cast=executeCompiledEffectSpell(initial,request,0,geometry,{next:()=>draws++===0?(natural-.5)/20:.01});
 assert.equal(cast.status,'completed',JSON.stringify(cast));
 assert.equal(cast.snapshot.state[0].focusPointsCurrent,0);
 assert.equal(cast.snapshot.state[0].actionsRemaining,1);
 assert.equal(cast.snapshot.state[0].attacksThisTurn,1);
 const after=cast.snapshot.state.find(a=>a.id===target.id)!;
 assert.equal(after.currentHp,100-(hit?rank:0));
 assert.equal(after.conditions.some(c=>c.name==='Lodged Projectile'),hit);
 assert.equal(cast.snapshot.receipts.at(-1)?.changes.some(c=>c.type===NATIVE_LODGED_PROJECTILE_CHANGE),hit);
 if(!hit)continue;
 const grant=after.conditions.find(c=>c.name==='Lodged Projectile')!;
 assert.deepEqual(grant.lodgedProjectile,{sourceId:WINTER_BOLT_SOURCE,castRank:rank,critical,remainingInteracts:critical?2:1});
 const g={turnOwnerId:target.id,round:1,sizeGeometry:{encounter:geometry.encounter,tileMap:geometry.tileMap},auraGeometry:{encounter:geometry.encounter,lightSources:[],darknessZones:[]}};
 const end=endTurnRequest('winter-bolt-end:'+rank+':'+natural,target.id);
 const burst=executeEndTurn(cast.snapshot,end,g,cast.snapshot.revision,{next:()=>.01});
 assert.equal(burst.status,'completed',JSON.stringify(burst));
 const amount=rank*(critical?2:1);
 assert.equal(burst.snapshot.state.find(a=>a.id===target.id)?.currentHp,100-rank-amount);
 assert.equal(burst.snapshot.state.find(a=>a.id===neighbor.id)?.currentHp,100-amount);
 assert.equal(burst.snapshot.state.find(a=>a.id===distant.id)?.currentHp,100);
 assert.equal(burst.snapshot.state.find(a=>a.id===target.id)?.conditions.some(c=>c.name==='Lodged Projectile'),false);
 assert.equal(executeEndTurn(burst.snapshot,end,g,cast.snapshot.revision,{next:()=>{throw Error('Duplicate burst roll');}}).status,'replayed');
}
