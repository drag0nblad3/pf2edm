import { pairedActivityRequest } from '../src/lib/rules/integration/basicCombatActions';
import assert from 'node:assert/strict';
import { initialCombatantSnapshot, previewBasicAction, strikeRequest, dispatchCombatAction } from '../src/lib/rules/integration/basicCombatActions';
import { SeededRandom } from '../src/lib/rules/core/transactionSupport';
import {updateLegacyCombatants as updateSnaggingFixture} from '../src/lib/rules/integration/basicCombatActions';
import {tickConditionDurations as tickSnaggingFixture} from '../src/lib/rules/combat/conditionState';
import { sword, hero, tileMap, geometry, blocker, enemy, defensiveGeometry } from './rules-atomic-strike.core-reactions-checkpoints.cases';
import { resumeCombatAction } from '../src/lib/rules/integration/basicCombatActions';
import { outcomeGeometry, grant, firstWeapon, secondWeapon, dual, armoredEnemy } from './rules-atomic-strike.outcome-and-paired-actions.cases';
import { exactFeat, exactEnemy } from './rules-atomic-strike.monster-and-press-actions.cases';


 // Assisting Shot's scope is native Strike rolls, not legacy/spell/skill attacks.
 import {strikeVariant,strikeVariantRequest} from '../src/lib/rules/integration/strikeVariants';
 import type {Combatant} from '../src/types/pf2e';
 const assistBow={...sword,id:'assist-bow',name:'Bow',isRanged:true,rangeIncrementFt:30,traits:[],attackBonus:15};
 const assistHero={...hero,level:2,attacksThisTurn:1,feats:[{...exactFeat,id:'assist',name:'Assisting Shot',level:2}],weapons:[assistBow]};
 const assistAlly={...hero,id:'ally',x:0,y:1};
 for(const nat of [1,10,20]){
   const fixture=initialCombatantSnapshot([assistHero,exactEnemy,assistAlly]);
   let rolls=0;
   const result=dispatchCombatAction(fixture,strikeVariantRequest('assist-'+nat,'hero','feats:UiQbjeqBUFjUtgUR','enemy',assistBow.id),0,geometry,{next:()=>rolls++===0?(nat-0.5)/20:0.5});
   assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
   assert.equal(result.snapshot.state[0].actionsRemaining,2);
   assert.equal(result.snapshot.state[0].attacksThisTurn,2);
   const mark=result.snapshot.state[1].conditions.find(c=>c.name==='Assisting Shot');
   assert.equal(mark?.value??0,nat===1?0:nat===20?2:1);
   if(!mark)continue;
   assert.equal(tickSnaggingFixture(result.snapshot.state,['hero'],'start').combatants[1].conditions.some(c=>c.name==='Assisting Shot'),false);
   const own=dispatchCombatAction(result.snapshot,strikeRequest('assist-own-'+nat,'hero','enemy',assistBow.id),result.snapshot.revision,geometry,{next:()=>0});
   assert.ok(own.route.route==='resolver'&&own.route.result.status==='completed');
   assert.equal(own.snapshot.state[1].conditions.some(c=>c.name==='Assisting Shot'),true);
   const allyGeometry={...geometry,strike:{...geometry.strike,turnOwnerId:'ally'}};
   const ally=dispatchCombatAction(own.snapshot,strikeRequest('assist-ally-'+nat,'ally','enemy','sword'),own.snapshot.revision,allyGeometry,{next:()=>0});
   assert.ok(ally.route.route==='resolver'&&ally.route.result.status==='completed',JSON.stringify(ally.route));
   assert.equal(ally.snapshot.state[1].conditions.some(c=>c.name==='Assisting Shot'),false);
   const check=ally.snapshot.receipts[ally.snapshot.receipts.length-1]?.events.find(e=>e.type==='check.before'&&e.data.kind==='attack');
   assert.equal(check?.data.bonus,sword.attackBonus+mark.value!);
 }
 for(const patch of [{attacksThisTurn:0},{feats:[]},{weapons:[{...assistBow,isRanged:false}]}]){
   const preview=previewBasicAction(initialCombatantSnapshot([{...assistHero,...patch},exactEnemy]),strikeVariantRequest('assist-invalid','hero','feats:UiQbjeqBUFjUtgUR','enemy',assistBow.id),geometry);
   assert.ok(preview.route==='resolver'&&!preview.result.allowed);
 }
 console.log('Assisting Shot: Press, success/critical bonus, self exclusion, consumption and expiry.');

 // Combat Grab uses the same attack roll for damage and its hold; the source's
 // free hand is reserved until the exact hold ends.
 import {availableHands as grabAvailableHands,equipWeapon as grabEquipWeapon} from '../src/lib/playerRules';
 const grabHero={...hero,level:2,attacksThisTurn:1,freeHands:1,heldWeaponHands:{sword:1},feats:[{...exactFeat,id:'combat-grab',name:'Combat Grab',level:2}]};
 for(const nat of [1,10,20]){
   const fixture=initialCombatantSnapshot([grabHero,exactEnemy]);
   let rolls=0;
   const result=dispatchCombatAction(fixture,strikeVariantRequest('combat-grab-'+nat,'hero','feats:dF1HR6TqyMz03o6F','enemy','sword'),0,geometry,{next:()=>rolls++===0?(nat-0.5)/20:0.5});
   assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
   assert.equal(result.snapshot.state[0].actionsRemaining,2);
   assert.equal(result.snapshot.state[0].attacksThisTurn,2);
   const hold=result.snapshot.state[1].conditions.find(c=>c.combatGrabHold);
   assert.equal(!!hold,nat!==1);
   assert.equal(grabAvailableHands(result.snapshot.state[0]),nat===1?1:0);
   if(!hold)continue;
   assert.equal(hold.name,'Grabbed');
   assert.equal(hold.sourceId,'hero');
   assert.equal(grabEquipWeapon(result.snapshot.state[0],{...sword,id:'other'},true),null);
   const end=tickSnaggingFixture(result.snapshot.state,['hero'],'end').combatants;
   assert.equal(grabAvailableHands(end[0]),0);
   const expired=tickSnaggingFixture(end,['hero'],'end').combatants;
   assert.equal(grabAvailableHands(expired[0]),1);
   assert.equal(expired[1].conditions.some(c=>c.combatGrabHold),false);
   const escaped=updateSnaggingFixture(result.snapshot,s=>s.map(c=>c.id==='enemy'?{...c,conditions:c.conditions.filter(k=>!k.combatGrabHold)}:c));
   assert.equal(grabAvailableHands(escaped.state[0]),1);
   const separated=updateSnaggingFixture(result.snapshot,s=>s.map(c=>c.id==='hero'?{...c,x:5}:c));
   assert.equal(grabAvailableHands(separated.state[0]),1);
 }
 for(const patch of [{attacksThisTurn:0},{feats:[]},{heldWeaponHands:{sword:2},freeHands:0}]){
   const preview=previewBasicAction(initialCombatantSnapshot([{...grabHero,...patch},exactEnemy]),strikeVariantRequest('grab-invalid','hero','feats:dF1HR6TqyMz03o6F','enemy','sword'),geometry);
   assert.ok(preview.route==='resolver'&&!preview.result.allowed);
 }
 console.log('Combat Grab: Press, one Strike, source hold, reserved hand, expiry and Escape cleanup.');

 // Brutish Shove and Dragging Strike: the common Press check and distinct
 // failure rider; optional reposition is not part of this native slice.
 const maneuverStrikes={brutish:'feats:gt9pvIicabSOe6pB',dragging:'feats:yAgFDUU8HfVK4KTy',sleek:'feats:Bm8votckjbge54bl'};
 const fighterManeuverStrikeRequest=(id:string,actorId:string,targetId:string,weaponId:string,mode:keyof typeof maneuverStrikes,pressMove?:{feet?:number;follow?:boolean;square?:{x:number;y:number}})=>{
  const request=strikeVariantRequest(id,actorId,maneuverStrikes[mode],targetId,weaponId);
  return pressMove?{...request,choices:{...request.choices,pressMove}} as typeof request:request;
 };
 import {pendingCombatPrompt as pressPrompt,combatPromptDecision as pressDecision} from '../src/lib/rules/integration/combatPrompt';
 import {reboundingTossRequest} from '../src/lib/rules/integration/basicCombatActions';
 for(const mode of ['brutish','dragging'] as const){
   const name=mode==='brutish'?'Brutish Shove':'Dragging Strike';
   const pressHero={...hero,level:2,size:'Medium' as const,attacksThisTurn:1,heldWeaponHands:{sword:2},freeHands:0,feats:[{...exactFeat,name,level:2}],weapons:[{...sword,attackBonus:15}]};
   for(const [nat,size,want] of [[1,'Medium',false],[3,'Medium',true],[3,'Large',true],[10,'Medium',true],[10,'Large',false],[20,'Medium',true]] as const){
     const foe={...exactEnemy,size,conditions:[{name:'Off-Guard' as const,vsId:'unrelated'}]};
     let rolls=0;
     const result=dispatchCombatAction(initialCombatantSnapshot([pressHero,foe]),fighterManeuverStrikeRequest('press-'+mode+'-'+nat+'-'+size,'hero','enemy','sword',mode),0,geometry,{next:()=>rolls++===0?(nat-0.5)/20:0.5});
     assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
     assert.equal(result.snapshot.state[0].actionsRemaining,2);
     assert.equal(result.snapshot.state[0].attacksThisTurn,2);
     assert.equal(result.snapshot.state[1].conditions.some(c=>c.fighterPressOffGuard),want);
     const expired=tickSnaggingFixture(result.snapshot.state,['hero'],'end').combatants;
     assert.equal(expired[1].conditions.some(c=>c.fighterPressOffGuard),false);
     assert.equal(expired[1].conditions.some(c=>c.vsId==='unrelated'),true);
   }
   for(const patch of [{attacksThisTurn:0},{feats:[]},...(mode==='brutish'?[{heldWeaponHands:{sword:1}}]:[])]){
     const preview=previewBasicAction(initialCombatantSnapshot([{...pressHero,...patch},exactEnemy]),fighterManeuverStrikeRequest('press-invalid','hero','enemy','sword',mode),geometry);
     assert.ok(preview.route==='resolver'&&!preview.result.allowed);
   }
 }
 console.log('Fighter Press strikes: size-gated hits, failure effects, grip requirement and independent expiry.');
 // Press movement riders: Brutish Shove shoves (and may follow), Dragging
 // Strike pulls while stepping back, Sleek Reposition moves the target.
 {
  const press=(name:string,patch:Record<string,unknown>={})=>({...hero,level:2,size:'Medium' as const,attacksThisTurn:1,heldWeaponHands:{sword:2},freeHands:0,feats:[{...exactFeat,name,level:2}],weapons:[{...sword,attackBonus:15}],...patch}) as typeof hero;
  const foe=(patch:Record<string,unknown>={})=>({...exactEnemy,size:'Medium' as const,...patch}) as typeof exactEnemy;
  const hit=(nat:number)=>{let rolls=0;return {next:()=>rolls++===0?(nat-0.5)/20:0.5};};
  const at=(r:ReturnType<typeof dispatchCombatAction>,id:string)=>{const c=r.snapshot.state.find(x=>x.id===id)!;return [c.x,c.y];};
  const run=(actor:typeof hero,target:typeof exactEnemy,mode:'brutish'|'dragging'|'sleek',nat:number,move?:{feet?:number;follow?:boolean;square?:{x:number;y:number}})=>{
   const r=dispatchCombatAction(initialCombatantSnapshot([actor,target]),fighterManeuverStrikeRequest('press-move-'+mode+'-'+nat+JSON.stringify(move??{}),'hero','enemy','sword',mode,move),0,geometry,hit(nat));
   assert.ok(r.route.route==='resolver'&&r.route.result.status==='completed',JSON.stringify(r.route));
   return r;
  };
  const shove=press('Brutish Shove');
  assert.deepEqual(at(run(shove,foe(),'brutish',10),'enemy'),[2,0],'success: shoved 5 feet');
  const followed=run(shove,foe(),'brutish',10,{follow:true});
  assert.deepEqual([at(followed,'enemy'),at(followed,'hero')],[[2,0],[1,0]],'Stride after it the same distance');
  assert.equal(followed.snapshot.state[0].actionsRemaining,2,'the follow is free');
  assert.deepEqual(at(run(shove,foe(),'brutish',20),'enemy'),[3,0],'critical: up to 10 feet');
  assert.deepEqual(at(run(shove,foe(),'brutish',20,{feet:5}),'enemy'),[2,0],'chosen shorter distance');
  assert.deepEqual(at(run(shove,foe(),'brutish',10,{feet:10}),'enemy'),[2,0],'never more than the degree allows');
  assert.deepEqual(at(run(shove,foe({size:'Large'}),'brutish',10),'enemy'),[1,0],'larger target is not moved');
  const powerful={...shove,level:4,feats:[...shove.feats!,{...exactFeat,name:'Powerful Shove',level:4}]} as typeof hero;
  const big=run(powerful,foe({size:'Large'}),'brutish',10);
  assert.deepEqual(at(big,'enemy'),[2,0],'Powerful Shove: a larger target is shoved');
  assert.ok(big.snapshot.state[1].conditions.some(c=>c.fighterPressOffGuard),'Powerful Shove: and off-guard');
  assert.deepEqual(at(run(powerful,foe({size:'Gargantuan'}),'brutish',10),'enemy'),[1,0],'Powerful Shove: at most two sizes larger');
  assert.deepEqual(at(run(shove,foe(),'brutish',3),'enemy'),[1,0],'no movement on a failure');
  const drag=press('Dragging Strike',{x:3}),far=foe({x:4});
  const dragged=run(drag,far,'dragging',10);
  assert.deepEqual([at(dragged,'enemy'),at(dragged,'hero')],[[3,0],[2,0]],'pulled 5 feet while stepping back');
  assert.deepEqual(at(run(drag,far,'dragging',10,{follow:false}),'enemy'),[4,0],'an adjacent foe cannot be pulled without stepping back');
  const sleek=press('Sleek Reposition',{heldWeaponHands:{sword:1},weapons:[{...sword,attackBonus:15,traits:['Finesse']}]});
  const moved=run(sleek,foe(),'sleek',10,{square:{x:1,y:1}});
  assert.deepEqual(at(moved,'enemy'),[1,1],'repositioned within reach');
  assert.deepEqual(at(run(sleek,foe(),'sleek',10,{square:{x:2,y:1}}),'enemy'),[1,0],'a square outside reach is not taken');
  assert.deepEqual(at(run(sleek,foe(),'sleek',10),'enemy'),[1,0],'no square, no Reposition');
  assert.ok(run(sleek,foe(),'sleek',3).snapshot.state[1].conditions.some(c=>c.fighterPressOffGuard),'failure: off-guard');
  assert.equal(moved.snapshot.state[1].conditions.length,0,'a hit repositions and leaves no condition');
  // Interactive play: the player picks the movement after the hit.
  const live={...geometry,strike:{...geometry.strike,outcomeWindows:true}};
  const ask=(actor:typeof hero,mode:'brutish'|'dragging'|'sleek',nat:number,label:string,target=foe())=>{
   const r=dispatchCombatAction(initialCombatantSnapshot([actor,target]),fighterManeuverStrikeRequest('press-ask-'+mode+nat+label,'hero','enemy','sword',mode),0,live,hit(nat));
   const prompt=pressPrompt(r.snapshot)!;
   assert.ok(prompt,JSON.stringify(r.route));
   const pick=prompt.choices.find(c=>c.label===label);
   assert.ok(pick,label+' in '+prompt.choices.map(c=>c.label).join(' | '));
   const done=resumeCombatAction(r.snapshot,pressDecision(prompt,pick.id),r.snapshot.revision,live,hit(nat)).snapshot;
   assert.equal(done.receipts.at(-1)?.status,'completed');
   return {prompt,done:{snapshot:done} as ReturnType<typeof dispatchCombatAction>};
  };
  const asked=ask(shove,'brutish',20,'Shove 10 ft and follow');
  assert.deepEqual(asked.prompt.choices.map(c=>c.label),['Do not Shove','Shove 5 ft','Shove 5 ft and follow','Shove 10 ft','Shove 10 ft and follow']);
  assert.deepEqual([at(asked.done,'enemy'),at(asked.done,'hero')],[[3,0],[2,0]]);
  assert.deepEqual(at(ask(shove,'brutish',10,'Do not Shove').done,'enemy'),[1,0]);
  assert.deepEqual(at(ask(drag,'dragging',10,'Pull 5 ft and move with it',far).done,'enemy'),[3,0]);
  assert.deepEqual(at(ask(sleek,'sleek',10,'Reposition the target to square 2, 2').done,'enemy'),[1,1]);
  assert.deepEqual(at(ask(sleek,'sleek',10,'Leave the target in place').done,'enemy'),[1,0]);
  for(const patch of [{weapons:[{...sword,attackBonus:15,traits:[]}]},{attacksThisTurn:0},{feats:[]}]){
   const preview=previewBasicAction(initialCombatantSnapshot([{...sleek,...patch} as typeof hero,foe()]),fighterManeuverStrikeRequest('sleek-invalid','hero','enemy','sword','sleek'),geometry);
   assert.ok(preview.route==='resolver'&&!preview.result.allowed,JSON.stringify(patch));
  }
  const wrong=previewBasicAction(initialCombatantSnapshot([shove,foe()]),{id:'wrong',actorId:'hero',actionId:'basic:strike',targetIds:['enemy'],choices:{weaponId:'sword',pressMove:{feet:5}}},geometry);
  assert.ok(wrong.route==='resolver'&&!wrong.result.allowed,'only press movement Strikes take the choice');
 }
 console.log('Press movement: Brutish Shove shove and follow, Dragging Strike pull, Sleek Reposition.');
 // Aggressive Block: Shield Block also shoves the adjacent attacker 5 feet,
 // or leaves it off-guard when it can't be moved.
 {
  const fighter=(patch:Record<string,unknown>={})=>({...blocker,level:2,feats:[{...exactFeat,name:'Aggressive Block',level:2}],...patch}) as typeof blocker;
  const block=(hero:typeof blocker,foe:typeof enemy)=>{
   const req=strikeRequest('aggr-'+hero.x+'-'+hero.feats?.length,'enemy','hero','sword');
   const pending=dispatchCombatAction(initialCombatantSnapshot([foe,hero]),req,0,defensiveGeometry,new SeededRandom(42));
   assert.equal(pending.snapshot.pending?.choices[0].actionId,'reaction:shield-block');
   const r=resumeCombatAction(pending.snapshot,{id:req.id+':r',transactionId:req.id,windowId:pending.snapshot.pending!.windowId,choiceId:pending.snapshot.pending!.choices[0].id},pending.snapshot.revision,defensiveGeometry,new SeededRandom(1));
   assert.ok(r.route.route==='resolver'&&r.route.result.status==='completed',JSON.stringify(r.route));
   return r.snapshot.state.find(c=>c.id==='enemy')!;
  };
  const pushed=block(fighter(),enemy);
  assert.deepEqual([pushed.x,pushed.y],[2,0],'shoved 5 feet away');
  const pinned=block(fighter({x:6}),{...enemy,x:7});
  assert.deepEqual([pinned.x,pinned.y],[7,0]);
  assert.ok(pinned.conditions.some(c=>c.name==='Off-Guard'&&c.sourceId==='hero'),'off-guard when it cannot be moved');
  const plain=block(fighter({feats:[]}),enemy);
  assert.deepEqual([plain.x,plain.y],[1,0],'no feat, no shove');
  const big=block(fighter(),{...enemy,size:'Large'} as typeof enemy);
  assert.ok(!big.conditions.some(c=>c.name==='Off-Guard'),'larger attacker unaffected');
 }
 console.log('Aggressive Block: shove or off-guard after Shield Block.');
 // Rebounding Toss: a thrown Strike that rebounds into a second enemy within
 // 10 feet of the first target on a hit; MAP increases only after both.
 {
  const javelin={...sword,id:'javelin',name:'Javelin',isRanged:true,rangeIncrementFt:30,reachFt:0,reload:0,traits:['Thrown 30'],attackBonus:15};
  const tosser={...hero,level:2,attacksThisTurn:0,heldWeaponHands:{javelin:1},freeHands:1,weapons:[javelin],feats:[{...exactFeat,name:'Rebounding Toss',level:2}]} as typeof hero;
  const first={...exactEnemy,x:3,y:0},second={...exactEnemy,id:'enemy-2',name:'Enemy 2',x:4,y:1};
  const toss=(actor:typeof hero,a:typeof exactEnemy,b:typeof exactEnemy|undefined,seed=7)=>dispatchCombatAction(initialCombatantSnapshot([actor,a,...(b?[b]:[])]),reboundingTossRequest('toss-'+seed+(b?.x??''),'hero',a.id,'javelin',b?.id),0,geometry,new SeededRandom(seed));
  const hit=[1,2,3,4,5,6,7,8].map(n=>toss(tosser,first,second,n)).find(r=>r.snapshot.state[1].currentHp<100)!;
  assert.ok(hit.route.route==='resolver'&&hit.route.result.status==='completed',JSON.stringify(hit.route));
  const [me,one,two]=hit.snapshot.state;
  assert.ok(one.currentHp<100&&two.currentHp<100,'both foes are struck');
  assert.equal(me.actionsRemaining,1);
  assert.equal(me.attacksThisTurn,2,'both Strikes count toward MAP');
  assert.equal(me.flourishUsed,true);
  const missed=toss(tosser,{...first,ac:60},second);
  assert.equal(missed.snapshot.state[2].currentHp,100,'no rebound after a miss');
  const far=toss(tosser,first,{...second,x:7,y:4});
  assert.ok(far.route.route==='resolver'&&far.route.result.status==='rejected','rebound target must be within 10 feet');
  const melee=toss({...tosser,weapons:[{...javelin,traits:[]}]} as typeof hero,first,second);
  assert.ok(melee.route.route==='resolver'&&melee.route.result.status==='rejected','requires a thrown weapon');
  const plain=toss({...tosser,feats:[]} as typeof hero,first,second);
  assert.ok(plain.route.route==='resolver'&&plain.route.result.status==='rejected','requires the feat');
  // Without a declared rebound, the player picks the second enemy after the hit.
  const third={...exactEnemy,id:'enemy-3',name:'Enemy 3',x:3,y:2};
  const ask=[1,2,3,4,5,6,7,8].map(n=>dispatchCombatAction(initialCombatantSnapshot([tosser,first,second,third]),reboundingTossRequest('toss-ask-'+n,'hero',first.id,'javelin'),0,geometry,new SeededRandom(n))).find(r=>r.snapshot.pending)!;
  const prompt=pressPrompt(ask.snapshot)!;
  assert.deepEqual(prompt.choices.map(c=>c.label),['Rebound to Enemy 2','Rebound to Enemy 3']);
  const chose=resumeCombatAction(ask.snapshot,pressDecision(prompt,prompt.choices[1].id),ask.snapshot.revision,geometry,new SeededRandom(1)).snapshot;
  assert.equal(chose.receipts.at(-1)?.status,'completed');
  assert.equal(chose.state.find(c=>c.id==='enemy-2')!.currentHp,100,'the other enemy is not struck');
  assert.equal(chose.state.find(c=>c.id==='hero')!.attacksThisTurn,2);
 }
 console.log('Rebounding Toss: rebound on a hit, deferred MAP, range and weapon gates; rebound enemy chosen after the hit.');

 // Combat Assessment offers one immediate free secret check and tracks
 // immunity for one day; only the board consumes the offer.
 const combatAssessmentRequest=(id:string,actor:string,target:string,weapon:string)=>strikeVariantRequest(id,actor,'feats:5FyvwI24mnROzh61',target,weapon);
 const assessmentHero={...hero,className:'Fighter',feats:[{...exactFeat,id:'assessment',name:'Combat Assessment',publishedFeatSourceId:'feats:5FyvwI24mnROzh61'}],weapons:[{...sword,attackBonus:10}]};
 const assessmentGeometry={...geometry,encounter:{...geometry.encounter,id:'assessment-encounter'},strike:{...geometry.strike,encounter:{...geometry.strike.encounter,id:'assessment-encounter'},nowSeconds:100}};
 const unknown=previewBasicAction(initialCombatantSnapshot([assessmentHero,exactEnemy]),combatAssessmentRequest('assessment-no-clock','hero','enemy','sword'),geometry);
 assert.ok(unknown.route==='resolver'&&!unknown.result.allowed);
 for(const [nat,bonus] of [[1,undefined],[4,undefined],[10,0],[20,2]] as const){
   let rolls=0;
   const result=dispatchCombatAction(initialCombatantSnapshot([assessmentHero,exactEnemy]),combatAssessmentRequest('assessment-'+nat,'hero','enemy','sword'),0,assessmentGeometry,{next:()=>rolls++===0?(nat-0.5)/20:0.5});
   assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
   assert.equal(result.snapshot.state[0].actionsRemaining,2);
   assert.equal(result.snapshot.state[0].attacksThisTurn,1);
   assert.equal(result.snapshot.state[0].combatAssessmentOffer?.bonus,bonus);
   assert.deepEqual(result.snapshot.state[1].sourceScopedEffects?.find(e=>e.sourceId==='feats:5FyvwI24mnROzh61')?.duration,{kind:'elapsed',expiresAtSeconds:86500});
   const nextActor={...result.snapshot.state[0],combatAssessmentOffer:undefined};
   const repeat=previewBasicAction(initialCombatantSnapshot([nextActor,result.snapshot.state[1]]),combatAssessmentRequest('assessment-repeat','hero','enemy','sword'),assessmentGeometry);
   assert.ok(repeat.route==='resolver'&&!repeat.result.allowed);
   const other={...nextActor,className:'Commander',id:'second-assessor'};
   const second=initialCombatantSnapshot([other,result.snapshot.state[1]]);
   for(const [now,allowed] of [[86499,false],[86500,true]] as const){
     const attempt=previewBasicAction(second,combatAssessmentRequest('assessment-other-'+now,other.id,'enemy','sword'),{...assessmentGeometry,strike:{...assessmentGeometry.strike,turnOwnerId:other.id,nowSeconds:now}});
     assert.ok(attempt.route==='resolver'&&attempt.result.allowed===allowed,JSON.stringify(attempt));
   }
 }
 console.log('Combat Assessment: one Strike, optional free check, all-caster elapsed day immunity.');

 // Lightning Swap: player-selected equipment loadout, one paid Flourish, no
 // MAP, reserved grapple hands and unsupported loadouts rejected.
 import {lightningSwapRequest,lightningSwapChoices} from '../src/lib/rules/integration/equipmentActions';
 const swapHero={...hero,level:2,freeHands:0,heldWeaponHands:{sword:2},feats:[{...exactFeat,id:'swap',name:'Lightning Swap',level:2}],weapons:[sword,{...sword,id:'knife',name:'Knife'},{...sword,id:'axe',name:'Axe'}]};
 const swapInit=initialCombatantSnapshot([swapHero,exactEnemy]);
 const swapChoice={kind:'swap' as const,weaponIds:['knife','axe'],shield:false};
 assert.ok(lightningSwapChoices(swapHero).some(c=>c.selection.weaponIds.join(',')==='knife,axe'));
 const swapped=dispatchCombatAction(swapInit,lightningSwapRequest('swap','hero',swapChoice),0,geometry,{next:()=>0.5});
 assert.ok(swapped.route.route==='resolver'&&swapped.route.result.status==='completed',JSON.stringify(swapped.route));
 assert.deepEqual(swapped.snapshot.state[0].heldWeaponHands,{knife:1,axe:1});
 assert.equal(swapped.snapshot.state[0].actionsRemaining,2);
 assert.equal(swapped.snapshot.state[0].attacksThisTurn,0);
 assert.equal(swapped.snapshot.state[0].flourishUsed,true);
 const swapRepeat=previewBasicAction(swapped.snapshot,lightningSwapRequest('swap-repeat','hero',{kind:'swap',weaponIds:['sword'],shield:false}),geometry);
 assert.ok(swapRepeat.route==='resolver'&&!swapRepeat.result.allowed);
 for(const bad of [{kind:'swap' as const,weaponIds:['knife','knife'],shield:false},{kind:'swap' as const,weaponIds:['missing'],shield:false},{kind:'swap' as const,weaponIds:['sword','knife'],shield:false}]){
   const preview=previewBasicAction(swapInit,lightningSwapRequest('swap-invalid','hero',bad),geometry);
   assert.ok(preview.route==='resolver'&&!preview.result.allowed);
 }
 console.log('Lightning Swap: selected legal loadout, single action, Flourish and validation.');

 // Devoted Guardian: a real Raise a Shield creates an immediate action
 // opportunity, and the ward's AC is a normal circumstance modifier.
 import {devotedGuardianRequest,shieldRequest as guardianShieldRequest} from '../src/lib/rules/integration/basicCombatActions';
 import {getEffectiveAC as guardianAC} from '../src/lib/rules/combat/statistics';
 const guardianActor={...hero,level:2,shieldHeld:true,shield:{name:'Tower Shield',acBonus:2,hardness:5,maxHp:20,currentHp:20},feats:[{...exactFeat,id:'devoted',name:'Devoted Guardian',level:2}]};
 const guardianAlly={...hero,id:'ward',x:0,y:1};
 const guardianInit=initialCombatantSnapshot([guardianActor,exactEnemy,guardianAlly]);
 const wardRequest=devotedGuardianRequest('ward','hero','ward');
 const wardBefore=previewBasicAction(guardianInit,wardRequest,geometry);
 assert.ok(wardBefore.route==='resolver'&&!wardBefore.result.allowed);
 const guardianRaised=dispatchCombatAction(guardianInit,guardianShieldRequest('guardian-raise','hero'),0,geometry,{next:()=>0.5});
 assert.ok(guardianRaised.route.route==='resolver'&&guardianRaised.route.result.status==='completed');
 assert.equal(guardianRaised.snapshot.state[0].lastRaiseShieldAction,true);
 const warded=dispatchCombatAction(guardianRaised.snapshot,wardRequest,guardianRaised.snapshot.revision,geometry,{next:()=>0.5});
 assert.ok(warded.route.route==='resolver'&&warded.route.result.status==='completed',JSON.stringify(warded.route));
 assert.equal(warded.snapshot.state[0].actionsRemaining,1);
 assert.equal(warded.snapshot.state[2].conditions.find(c=>c.name==='Devoted Guardian')?.value,2);
 assert.equal(guardianAC(warded.snapshot.state[2],null,warded.snapshot.state,tileMap).ac,guardianAlly.ac+2);
 const separatedWard=updateSnaggingFixture(warded.snapshot,s=>s.map(c=>c.id==='ward'?{...c,y:4}:c));
 assert.equal(separatedWard.state[2].conditions.some(c=>c.name==='Devoted Guardian'),false);
 const loweredWard=updateSnaggingFixture(warded.snapshot,s=>s.map(c=>c.id==='hero'?{...c,conditions:[]}:c));
 assert.equal(loweredWard.state[2].conditions.some(c=>c.name==='Devoted Guardian'),false);
 const interruptedWard=dispatchCombatAction(guardianRaised.snapshot,strikeRequest('guardian-interrupt','hero','enemy','sword'),guardianRaised.snapshot.revision,geometry,{next:()=>0});
 const wardAfterOtherAction=previewBasicAction(interruptedWard.snapshot,wardRequest,geometry);
 assert.ok(wardAfterOtherAction.route==='resolver'&&!wardAfterOtherAction.result.allowed);
 console.log('Devoted Guardian: immediately after Raise, typed AC, adjacency and shield lifecycle.');

 // Shield-grip mechanics derive weapon statistics from the currently held
 // shield without changing its imported base profile.
 import {fighterShieldGripRequest} from '../src/lib/rules/integration/basicCombatActions';
 import {effectiveShieldHardness,effectiveShieldWeapon,availableHands as shieldGripHands,weaponReady as shieldGripReady} from '../src/lib/playerRules';
 import {collectShieldWeaponAdjustments,readEquipmentModeSelection} from '../src/lib/rules/integration/equipmentModeState';
 import {AGILE_SHIELD_MODE,GRASPING_REACH_MODE} from '../src/lib/rules/integration/equipmentModeDefinitions';
 const shieldBoss={...sword,id:'boss',name:'Shield Boss',traits:[],damageDie:6};
 const fighterShieldHero={...hero,heldWeaponHands:{},shieldHeld:true,freeHands:1,shield:{name:'Steel Shield',acBonus:2,hardness:5,maxHp:20,currentHp:20},weapons:[shieldBoss],feats:[{...exactFeat,name:'Everstand Stance'},{...exactFeat,name:'Agile Shield Grip',publishedFeatSourceId:'feats:dFQj6gLrbQi7APiA'}]};
 const fighterShieldInit=initialCombatantSnapshot([fighterShieldHero,exactEnemy]);
 assert.equal(shieldGripReady(fighterShieldHero,shieldBoss),true);
 const stanceGrip=dispatchCombatAction(fighterShieldInit,fighterShieldGripRequest('everstand','hero',true),0,geometry,{next:()=>0.5});
 assert.ok(stanceGrip.route.route==='resolver'&&stanceGrip.route.result.status==='completed',JSON.stringify(stanceGrip.route));
 assert.equal(shieldGripHands(stanceGrip.snapshot.state[0]),0);
 assert.equal(effectiveShieldHardness(stanceGrip.snapshot.state[0]),7);
 assert.equal(effectiveShieldWeapon(stanceGrip.snapshot.state[0],shieldBoss).damageDie,8);
 assert.deepEqual(collectShieldWeaponAdjustments(stanceGrip.snapshot.state[0],shieldBoss),[
  {sourceId:'feat:everstand-stance',baseDieStep:'upgrade'}
 ]);
 assert.equal(effectiveShieldWeapon(stanceGrip.snapshot.state[0],{...shieldBoss,damageDie:12}).damageDie,12);
 assert.equal(stanceGrip.snapshot.state[0].weapons[0].damageDie,6);
 const brokenGrip=updateSnaggingFixture(stanceGrip.snapshot,s=>s.map(c=>c.id==='hero'?{...c,shield:{...fighterShieldHero.shield,currentHp:1}}:c));
 assert.equal(effectiveShieldHardness(brokenGrip.state[0]),5);
 assert.equal(shieldGripHands(brokenGrip.state[0]),1);
 const agileGrip=dispatchCombatAction(fighterShieldInit,fighterShieldGripRequest('agile','hero',false),0,geometry,{next:()=>0.5});
 assert.ok(agileGrip.route.route==='resolver'&&agileGrip.route.result.status==='completed',JSON.stringify(agileGrip.route));
 import {mutate as applyModeReceipt} from '../src/lib/rules/integration/basicCombatState';
 const agileActor=agileGrip.snapshot.state[0];
 const modeReceipt=agileGrip.snapshot.receipts.flatMap(r=>r.changes).find(c=>c.type==='equipment.mode-toggle')!;
 assert.ok(modeReceipt);
 assert.throws(()=>applyModeReceipt(agileGrip.snapshot.state,modeReceipt),/Stale or forged/);
 assert.throws(()=>applyModeReceipt(fighterShieldInit.state,{...modeReceipt,source:{...modeReceipt.source,id:'feats:wrong'}}),/Unbound/);
 assert.throws(()=>applyModeReceipt(fighterShieldInit.state,{...modeReceipt,data:{...modeReceipt.data,after:'forged'}}),/Stale or forged/);
 assert.equal(agileActor.shieldAgileGrip,undefined);
 assert.equal(readEquipmentModeSelection(agileActor,AGILE_SHIELD_MODE),'agile');
 assert.equal(readEquipmentModeSelection(agileActor,GRASPING_REACH_MODE),null);
 assert.throws(()=>applyModeReceipt(fighterShieldInit.state,{...modeReceipt,data:{...modeReceipt.data,selected:'boss'}}),/Held shield/);
 assert.equal(agileActor.sourceScopedEffects?.find(e=>e.sourceId==='feats:dFQj6gLrbQi7APiA')?.option,'equipment:shield-mode:agile');
 assert.equal(effectiveShieldWeapon({...fighterShieldHero,shieldAgileGrip:true},shieldBoss).damageDie,6);
 assert.equal(effectiveShieldWeapon({...agileActor,feats:[]},shieldBoss).damageDie,6);
 assert.equal(effectiveShieldWeapon({...agileActor,id:'foreign'},shieldBoss).damageDie,6);
 assert.equal(effectiveShieldWeapon({...agileActor,sourceScopedEffects:[...agileActor.sourceScopedEffects!,...agileActor.sourceScopedEffects!]},shieldBoss).damageDie,6);
 const stowed=updateSnaggingFixture(agileGrip.snapshot,s=>s.map(c=>c.id==='hero'?{...c,shieldHeld:false}:c));
 assert.ok(!stowed.state[0].sourceScopedEffects?.some(e=>e.sourceId==='feats:dFQj6gLrbQi7APiA'));
 assert.equal(effectiveShieldWeapon({...stowed.state[0],shieldHeld:true},shieldBoss).damageDie,6);
 const agileBoss=effectiveShieldWeapon(agileActor,shieldBoss);
 assert.equal(agileBoss.damageDie,4);
 assert.ok(agileBoss.traits.includes('agile'));
 assert.deepEqual(collectShieldWeaponAdjustments(agileActor,shieldBoss),[
  {sourceId:'feats:dFQj6gLrbQi7APiA',baseDieFaces:4,addTraits:['agile']}
 ]);
 assert.deepEqual(collectShieldWeaponAdjustments(agileActor,sword),[]);
 assert.deepEqual(effectiveShieldWeapon(agileActor,{...shieldBoss,traits:['Agile']}).traits,['Agile']);
 assert.deepEqual(shieldBoss.traits,[]);
 assert.equal(shieldBoss.damageDie,6);
 const warfareFeat={...exactFeat,name:'Shield Warfare',publishedFeatSourceId:'feats:ixB3oIqCxKwW0VzG',sourceLink:undefined};
 const guardian={...fighterShieldHero,className:'Guardian',feats:[warfareFeat]};
 assert.equal(effectiveShieldWeapon(guardian,shieldBoss).damageDie,8);
 assert.equal(effectiveShieldWeapon({...guardian,shieldHeld:false},shieldBoss).damageDie,6);
 assert.equal(effectiveShieldWeapon({...guardian,feats:[]},shieldBoss).damageDie,6);
 assert.equal(effectiveShieldWeapon({...guardian,feats:[{...warfareFeat,publishedFeatSourceId:'feats:wrong'}]},shieldBoss).damageDie,6);
 assert.equal(effectiveShieldWeapon(guardian,sword).damageDie,sword.damageDie);
 assert.equal(effectiveShieldWeapon({...guardian,stanceState:stanceGrip.snapshot.state[0].stanceState},shieldBoss).damageDie,8);
 assert.equal(shieldBoss.damageDie,6);
 const normalGrip=dispatchCombatAction(agileGrip.snapshot,fighterShieldGripRequest('normal','hero',false),agileGrip.snapshot.revision,geometry,{next:()=>0.5});
 assert.ok(normalGrip.route.route==='resolver'&&normalGrip.route.result.status==='completed');
 assert.equal(effectiveShieldWeapon(normalGrip.snapshot.state[0],shieldBoss).damageDie,6);
 assert.ok(!normalGrip.snapshot.state[0].sourceScopedEffects?.some(e=>e.sourceId==='feats:dFQj6gLrbQi7APiA'));
 console.log('Shield grip: hands, Hardness, damage dice, agile toggle and cleanup.');

 // United Assault: distinct attributed sources, self exclusion, cap,
 // normal damage on an empty history and shared Flourish expenditure.
 const unitedAssaultRequest=(id:string,actor:string,target:string,weapon:string)=>strikeVariantRequest(id,actor,'feats:yYLVGhedXD7lFQMn',target,weapon);
 const unitedAssaultBonus=(a:Combatant,t:Combatant)=>strikeVariant('feats:yYLVGhedXD7lFQMn')!.damage!(a,a.weapons[0],t)?.damageModifiers?.[0].value;
 const unitedHero={...hero,level:2,feats:[{...exactFeat,name:'United Assault',level:2}]};
 const unitedFoe={...exactEnemy,damageSourceIdsSinceTurnEnd:['hero','ally1','ally1','ally2','ally3','ally4','ally5']};
 assert.equal(unitedAssaultBonus(unitedHero,unitedFoe),4);
 assert.equal(unitedAssaultBonus(unitedHero,{...exactEnemy,damageSourceIdsSinceTurnEnd:['hero','ally1','ally1']}),1);
 assert.equal(unitedAssaultBonus(unitedHero,exactEnemy),0);
 const unitedInit=initialCombatantSnapshot([unitedHero,unitedFoe]);
 const unitedResult=dispatchCombatAction(unitedInit,unitedAssaultRequest('united','hero','enemy','sword'),0,geometry,{next:()=>0.5});
 assert.ok(unitedResult.route.route==='resolver'&&unitedResult.route.result.status==='completed',JSON.stringify(unitedResult.route));
 assert.equal(unitedResult.snapshot.state[0].actionsRemaining,2);
 assert.equal(unitedResult.snapshot.state[0].attacksThisTurn,1);
 assert.equal(unitedResult.snapshot.state[0].flourishUsed,true);
 const unitedAgain=previewBasicAction(unitedResult.snapshot,unitedAssaultRequest('united-repeat','hero','enemy','sword'),geometry);
 assert.ok(unitedAgain.route==='resolver'&&!unitedAgain.result.allowed);
 console.log('United Assault: distinct sources, cap and Flourish.');

 // Twin Feint: separate damage, sequential MAP, second-only Off-Guard.
 {
 const rogue={...dual,className:'Rogue',level:1,feats:[grant('Twin Feint')],attacksThisTurn:0,sneakAttackDice:1,sneakAttackDie:6,weapons:[{...firstWeapon,attackBonus:30},{...secondWeapon,attackBonus:30,traits:['finesse']}]};
 const foe={...armoredEnemy,ac:15,currentHp:1000,maxHp:1000,conditions:[]};
 const req=pairedActivityRequest('twin-feint','twin-feint',rogue.id,foe.id,['sword','other']);
 const res=dispatchCombatAction(initialCombatantSnapshot([rogue,foe]),req,0,outcomeGeometry,new SeededRandom(42));
 assert.ok(res.route.route==='resolver'&&res.route.result.status==='completed',JSON.stringify(res.route));
 assert.equal(res.snapshot.state[0].actionsRemaining,1);
 assert.equal(res.snapshot.state[0].attacksThisTurn,2);
 assert.equal(Boolean(res.snapshot.state[0].flourishUsed),false);
 const checks=res.snapshot.receipts[0].events.filter(e=>e.type==='check.before'&&e.data.kind==='attack');
 assert.deepEqual(checks.map(e=>e.data.map),[0,1]);
 assert.equal(Number(checks[1].data.ac),Number(checks[0].data.ac)-2);
 const damage=res.snapshot.receipts[0].changes.filter(c=>c.type==='strike.damage');
 assert.equal(damage.length,2);
 const precision=(d:typeof damage[number])=>(d.data.packets as unknown as {precision?:number}[]).reduce((n,p)=>n+(p.precision??0),0);
 assert.equal(precision(damage[0]),0);assert.ok(precision(damage[1])>0);
 assert.equal(res.snapshot.state[1].conditions.some(c=>c.name==='Off-Guard'),false);
 assert.equal(dispatchCombatAction(initialCombatantSnapshot([{...rogue,feats:[]},foe]),req,0,outcomeGeometry,new SeededRandom(42)).snapshot.revision,0);
 assert.equal(dispatchCombatAction(initialCombatantSnapshot([rogue,foe]),{...req,choices:{weaponIds:['sword','sword']}},0,outcomeGeometry,new SeededRandom(42)).snapshot.revision,0);
 console.log('Twin Feint: two actions, two independent Strikes, second-only Off-Guard and precision, no Flourish or persistent condition.');
 // Twin Distraction: both Strikes dealt damage -> Will save vs class DC or stupefied 1 until the end of the rogue's next turn.
 const distracting={...rogue,level:4,classDC:40,feats:[grant('Twin Feint'),{...grant('Twin Distraction'),category:'Class' as const,level:4}]};
 // The rider is the shared class-DC save leaf; its condition duration needs the encounter clock.
 const tdGeometry={...outcomeGeometry,encounter:{...outcomeGeometry.encounter,id:'td-encounter'},strike:{...outcomeGeometry.strike,encounter:{...outcomeGeometry.strike.encounter,id:'td-encounter'}}};
 const isTdSave=(e:{id:string;type:string;data:Record<string,unknown>})=>e.type==='check.degree'&&e.data.statistic==='will'&&String(e.id).includes('activity:twin-feint:rider-save');
 const td=dispatchCombatAction(initialCombatantSnapshot([distracting,foe]),req,0,tdGeometry,new SeededRandom(42));
 assert.ok(td.route.route==='resolver'&&td.route.result.status==='completed',JSON.stringify(td.route.route==='resolver'&&td.route.result.status==='rejected'?td.route.result.issues:td.route));
 const tdSave=td.snapshot.receipts[0].events.find(isTdSave);
 assert.ok(tdSave&&tdSave.data.dc===40,'Will save against class DC');
 const stupefied=td.snapshot.state[1].conditions.find(c=>c.name==='Stupefied');
 assert.ok(['failure','criticalFailure'].includes(String(tdSave!.data.degree))?stupefied?.value===1&&(stupefied.durationRounds===2&&stupefied.expiresOnId===rogue.id||JSON.stringify(stupefied).includes('end')):!stupefied,JSON.stringify(stupefied));
 const missed=dispatchCombatAction(initialCombatantSnapshot([{...distracting,weapons:[{...firstWeapon,attackBonus:-30},{...secondWeapon,attackBonus:30,traits:['finesse']}]},foe]),req,0,tdGeometry,new SeededRandom(42));
 assert.ok(missed.route.route==='resolver'&&missed.route.result.status==='completed');
 assert.ok(!missed.snapshot.receipts[0].events.some(isTdSave),'no save unless both Strikes dealt damage');
 console.log('Twin Distraction: Will save after two damaging Twin Feint Strikes.');
 }

// A prior allied targeting occurrence is not the assessment's own Strike;
// the observer's next start keeps it, the following start expires it.
import {advanceCombatOwnedEffects} from '../src/lib/rules/integration/liveCompiledEffects';
{
 const commander={...assessmentHero,className:'Commander',level:4,feats:[...(assessmentHero.feats??[]),{...exactFeat,name:'Observational Analysis',level:4,publishedFeatSourceId:'feats:bYyou5TjkCmzoizu'}]};
 const ally={...hero,id:'observing-ally',x:1,y:1};
 const target={...exactEnemy,currentHp:100,maxHp:100};
 const start=initialCombatantSnapshot([commander,target,ally]);
 const prior=dispatchCombatAction(start,strikeRequest('prior-target','observing-ally','enemy','sword'),0,{...geometry,strike:{...geometry.strike,turnOwnerId:ally.id}},{next:()=>0});
 assert.ok(prior.route.route==='resolver'&&prior.route.result.status==='completed',JSON.stringify(prior.route));
 const marked=prior.snapshot.state.find(c=>c.id===commander.id)!;
 const valid=advanceCombatOwnedEffects(marked,{kind:'turn',actorId:commander.id,boundary:'start'});
 const stale=advanceCombatOwnedEffects(valid,{kind:'turn',actorId:commander.id,boundary:'start'});
 for(const [actor,nat,bonus] of [[commander,10,0],[valid,10,2],[valid,20,4],[stale,20,2]] as const){
  let rolls=0;
  const r=dispatchCombatAction(initialCombatantSnapshot([actor,target,ally]),combatAssessmentRequest('observed-'+bonus,'hero','enemy','sword'),0,assessmentGeometry,{next:()=>rolls++===0?(nat-.5)/20:.5});
  assert.ok(r.route.route==='resolver'&&r.route.result.status==='completed',JSON.stringify(r.route));
  assert.equal(r.snapshot.state[0].combatAssessmentOffer?.bonus,bonus);
 }
}
