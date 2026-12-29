import {athleticsMapCandidates} from '../src/lib/rules/combat/classFeatPassives';
import {ownedAttackMapCandidates} from '../src/lib/rules/imports/ownedCheckRules';
import {computeMAP} from '../src/lib/pf2eRules';
import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {initialCombatantSnapshot,strikeRequest,dispatchCombatAction,resumeCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {SeededRandom,validEncounterStartEvidence} from '../src/lib/rules/core/transactionSupport';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {hero,lowAttack,defensiveGeometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {grantTemporaryPanache} from '../src/lib/rules/integration/swashbucklerReactions';

// Flashy Dodge: +2 circumstance AC against the triggering attack; a miss
// grants panache until the end of the swashbuckler's next turn.
{
 const swash={...hero,className:'Swashbuckler',ac:15,feats:[classifyImportedFeat('Flashy Dodge','Class',1)]} as Combatant;
 const run=(defender:Combatant,seed:number,accept:boolean)=>{
  const init=initialCombatantSnapshot([lowAttack,defender]);
  const request=strikeRequest('flashy-'+seed,'enemy','hero','sword');
  const pending=dispatchCombatAction(init,request,0,defensiveGeometry,new SeededRandom(seed===999?42:seed));
  assert.ok(pending.snapshot.pending,JSON.stringify(pending.route));
  const choice=pending.snapshot.pending!.choices.find(c=>c.actionId==='reaction:flashy-dodge');
  assert.ok(choice,'Flashy Dodge offered when targeted');
  const response={id:'flashy-response-'+seed,transactionId:request.id,windowId:pending.snapshot.pending!.windowId,choiceId:accept?choice!.id:null};
  const done=resumeCombatAction(JSON.parse(JSON.stringify(pending.snapshot)),response,pending.snapshot.revision,defensiveGeometry,new SeededRandom(seed));
  assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
  return done.snapshot.state.find(c=>c.id==='hero')!;
 };
 const dodged=run(swash,999,true);
 assert.equal(dodged.currentHp,20,'the +2 AC turns the attack into a miss');
 assert.equal(dodged.reactionAvailable,false);
 const panache=dodged.conditions.find(c=>c.name==='Panache');
 assert.deepEqual(panache&&{rounds:panache.durationRounds,at:panache.expiresAt,on:panache.expiresOnId},{rounds:1,at:'end',on:'hero'},'panache lasts to the end of the next turn');
 const declined=run(swash,999,false);
 assert.ok(declined.currentHp<20,'without the reaction the same roll hits');
 assert.ok(!declined.conditions.some(c=>c.name==='Panache'));
 // Encumbered: the requirement fails, so no offer.
 const encumbered=dispatchCombatAction(initialCombatantSnapshot([lowAttack,{...swash,conditions:[{name:'Encumbered'}]} as Combatant]),strikeRequest('flashy-enc','enemy','hero','sword'),0,defensiveGeometry,new SeededRandom(42));
 assert.ok(!encumbered.snapshot.pending?.choices.some(c=>c.actionId==='reaction:flashy-dodge'));
 // A hit despite the dodge gives no panache.
 let hitSeed=-1;
 for(let seed=1;seed<200&&hitSeed<0;seed++){const after=run(swash,seed,true);if(after.currentHp<20){hitSeed=seed;assert.ok(!after.conditions.some(c=>c.name==='Panache'),'no panache on a hit');}}
 assert.ok(hitSeed>0,'found a hitting roll');
 // Permanent panache is never shortened; own-turn grants last two turn ends.
 const permanent={...swash,conditions:[{name:'Panache'}]} as Combatant;
 assert.equal(grantTemporaryPanache(permanent,'enemy'),permanent);
 assert.equal(grantTemporaryPanache(swash,'hero').conditions.find(c=>c.name==='Panache')?.durationRounds,2);
}
console.log('Flashy Dodge: +2 AC reaction, panache on a miss only, encumbrance requirement');

// Extravagant Parry: 1 action, +1 circumstance AC (+2 with a free hand or a
// parry weapon) until the start of the next turn; a Strike that misses while
// the bonus applies grants panache until the end of the next turn.
import {previewBasicAction} from '../src/lib/rules/integration/basicCombatActions';
import {extravagantParryRequest} from '../src/lib/rules/integration/basicCombatRegistry';
import {extravagantParryBonus} from '../src/lib/playerRules';
import {getEffectiveAC} from '../src/lib/rules/combat/statistics';
import {geometry as heroTurn} from './rules-atomic-strike.core-reactions-checkpoints.cases';
{
 const rapier={id:'rapier',name:'Rapier',attackBonus:7,damageDice:1,damageDie:6,damageBonus:2,damageType:'piercing',isRanged:false,reachFt:5,reload:0,traits:['Deadly d8','Disarm','Finesse'],propertyRunes:[],handsRequired:1} as unknown as Combatant['weapons'][number];
 const dagger={...rapier,id:'dagger',name:'Main-gauche',traits:['Agile','Parry','Finesse']} as Combatant['weapons'][number];
 const swash={...hero,className:'Swashbuckler',ac:15,weapons:[rapier,dagger],heldWeaponHands:{rapier:1,dagger:1},freeHands:0,feats:[classifyImportedFeat('Extravagant Parry','Class',1)]} as Combatant;
 const twoWeapon={...swash,weapons:[rapier,{...dagger,traits:['Agile','Finesse']}]} as Combatant;
 const parried=dispatchCombatAction(initialCombatantSnapshot([twoWeapon,lowAttack]),extravagantParryRequest('ep-1','hero'),0,heroTurn,new SeededRandom(1));
 assert.ok(parried.route.route==='resolver'&&parried.route.result.status==='completed',JSON.stringify(parried.route));
 const p=parried.snapshot.state[0];
 assert.equal(p.actionsRemaining,2);
 assert.equal(extravagantParryBonus(p),1,'two weapons, no free hand, no parry trait: +1');
 assert.equal(getEffectiveAC(p,lowAttack,[p,lowAttack],heroTurn.tileMap).ac,16);
 assert.equal(extravagantParryBonus({...p,weapons:swash.weapons}),2,'a held parry weapon: +2');
 assert.equal(extravagantParryBonus({...p,heldWeaponHands:{rapier:1}}),2,'a free hand: +2');
 assert.equal(extravagantParryBonus({...p,heldWeaponHands:{}}),0,'lost without a one-handed weapon');
 const again=previewBasicAction(parried.snapshot,extravagantParryRequest('ep-2','hero'),heroTurn);
 assert.ok(again.route==='resolver'&&!again.result.allowed,'already parrying');
 const empty=previewBasicAction(initialCombatantSnapshot([{...swash,heldWeaponHands:{}},lowAttack]),extravagantParryRequest('ep-3','hero'),heroTurn);
 assert.ok(empty.route==='resolver'&&!empty.result.allowed,'needs a held one-handed weapon');
 const noFeat=previewBasicAction(initialCombatantSnapshot([{...swash,feats:[]},lowAttack]),extravagantParryRequest('ep-4','hero'),heroTurn);
 assert.ok(noFeat.route==='resolver'&&!noFeat.result.allowed,'needs the feat');
 assert.equal(classifyImportedFeat('Extravagant Parry','Class',1).combatActionKey,'extravagant_parry');
 // Enemy Strikes the parrying swashbuckler: misses grant panache, hits don't.
 const parrying={...p,weapons:swash.weapons,reactionAvailable:false} as Combatant;
 let miss=false,hit=false;
 for(let seed=1;seed<300&&!(miss&&hit);seed++){
  const r=dispatchCombatAction(initialCombatantSnapshot([lowAttack,parrying]),strikeRequest('ep-strike-'+seed,'enemy','hero','sword'),0,defensiveGeometry,new SeededRandom(seed));
  assert.ok(r.route.route==='resolver'&&r.route.result.status==='completed',JSON.stringify(r.route));
  const after=r.snapshot.state.find(c=>c.id==='hero')!;
  const panache=after.conditions.find(c=>c.name==='Panache');
  if(after.currentHp===20&&!miss){miss=true;assert.deepEqual(panache&&[panache.durationRounds,panache.expiresAt],[1,'end'],'miss grants panache');}
  if(after.currentHp<20&&!hit){hit=true;assert.equal(panache,undefined,'a hit grants nothing');}
 }
 assert.ok(miss&&hit);
 const unparried=dispatchCombatAction(initialCombatantSnapshot([lowAttack,{...swash,reactionAvailable:false} as Combatant]),strikeRequest('ep-none','enemy','hero','sword'),0,defensiveGeometry,new SeededRandom(42));
 assert.ok(!unparried.snapshot.state.find(c=>c.id==='hero')!.conditions.some(c=>c.name==='Panache'),'no parry, no panache');
}
console.log('Extravagant Parry: parry action and AC, requirement lapse, panache when a Strike misses');

// Finishers as native Strikes: Confident Finisher (half precision dice on a
// failure), Unbalancing Finisher (off-guard after damage), Finishing
// Follow-Through (panache back on a kill), panache spent and attack lock.
import {finisherRequest,strikeRequest as plainStrike} from '../src/lib/rules/integration/basicCombatActions';
import {CONFIDENT_FINISHER,UNBALANCING_FINISHER} from '../src/lib/rules/integration/swashbucklerFinishers';
import {enemy} from './rules-atomic-strike.core-reactions-checkpoints.cases';
{
 const rapier={id:'rapier',name:'Rapier',attackBonus:7,damageDice:1,damageDie:6,damageBonus:2,damageType:'piercing',isRanged:false,reachFt:5,reload:0,traits:['Deadly d8','Disarm','Finesse'],propertyRunes:[],handsRequired:1} as unknown as Combatant['weapons'][number];
 const club={...rapier,id:'club',name:'Club',traits:[]} as Combatant['weapons'][number];
 const swash={...hero,className:'Swashbuckler',weapons:[rapier,club],heldWeaponHands:{rapier:1},conditions:[{name:'Panache'}],feats:[classifyImportedFeat('Unbalancing Finisher','Class',2),classifyImportedFeat('Finishing Follow-Through','Class',2)],level:2} as Combatant;
 const foe={...enemy,currentHp:100,maxHp:100,ac:15} as Combatant;
 const run=(actor:Combatant,target:Combatant,actionId:typeof CONFIDENT_FINISHER|typeof UNBALANCING_FINISHER,seed:number,weaponId='rapier')=>{
  const r=dispatchCombatAction(initialCombatantSnapshot([actor,target]),finisherRequest('fin-'+actionId+seed,'hero',actionId,'enemy',weaponId),0,heroTurn,new SeededRandom(seed));
  const events=r.snapshot.receipts.at(-1)?.events??[];
  const degree=events.find(e=>e.type==='check.after'&&e.data.kind==='attack')?.data.degree;
  const damage=events.find(e=>e.type==='damage.before');
  return {r,degree,damage,hero:r.snapshot.state[0],foe:r.snapshot.state[1]};
 };
 const find=(want:string,actor:Combatant,target:Combatant,actionId:typeof CONFIDENT_FINISHER|typeof UNBALANCING_FINISHER)=>{
  for(let seed=1;seed<400;seed++){const x=run(actor,target,actionId,seed);if(x.degree===want)return x;}
  throw Error('No '+want+' roll');
 };
 const hit=find('success',swash,foe,CONFIDENT_FINISHER);
 const packets=hit.damage!.data.packets as unknown as {amount:number;precision?:number}[];
 assert.ok(packets[0].precision!>=2&&packets[0].precision!<=12,'2d6 precision on a finisher, not the flat +2');
 assert.equal(hit.hero.finisherUsed,true);
 assert.ok(!hit.hero.conditions.some(c=>c.name==='Panache'),'panache spent');
 assert.equal(hit.hero.actionsRemaining,2);
 const locked=dispatchCombatAction(hit.r.snapshot,plainStrike('after-finisher','hero','enemy','rapier'),hit.r.snapshot.revision,heroTurn,new SeededRandom(3));
 assert.notEqual(locked.route.route==='resolver'&&locked.route.result.status,'completed','no attack actions after a finisher');
 const miss=find('failure',swash,foe,CONFIDENT_FINISHER);
 const half=miss.damage!.data.packets as unknown as {amount:number;precision?:number;type:string}[];
 assert.ok(half[0].amount>=1&&half[0].amount<=6&&half[0].precision===half[0].amount&&half[0].type==='piercing','failure: half of 2d6 as precision weapon damage');
 assert.equal(miss.foe.currentHp,100-half[0].amount);
 const advanced={...swash,level:8,feats:[...swash.feats!,{...classifyImportedFeat('Precise Finisher','Class',6),slot:'Class Feat 6'},{...classifyImportedFeat('Combination Finisher','Class',6),slot:'Class Feat 8'}]};
 const map=(actor:Combatant,weapon:typeof rapier,finisher:boolean,attacks:number)=>computeMAP(attacks,weapon.traits,false,ownedAttackMapCandidates(actor,weapon,finisher));
 assert.equal(map(advanced,rapier,true,1),-4);
 assert.equal(map(advanced,rapier,true,2),-8);
 const agile={...rapier,traits:[...rapier.traits,'Agile']};
 assert.equal(map(advanced,agile,true,1),-3);
 assert.equal(map(advanced,agile,true,2),-6);
 assert.equal(map(advanced,rapier,false,1),-5);
 assert.equal(map({...advanced,level:5},rapier,true,1),-5);
 const full=find('failure',advanced,foe,CONFIDENT_FINISHER);
 const normal=find('failure',{...advanced,feats:advanced.feats.filter(f=>f.name!=='Precise Finisher')},foe,CONFIDENT_FINISHER);
 assert.equal(Math.floor(Number(full.damage!.data.amount)/2),normal.damage!.data.amount,'full precision on same failure roll');

 const fumble=find('criticalFailure',swash,{...foe,ac:40} as Combatant,CONFIDENT_FINISHER);
 assert.equal(fumble.damage,undefined,'no failure effect on a critical failure');
 assert.equal(fumble.hero.finisherUsed,true);
 // Requirements: panache and a Precise Strike weapon.
 const noPanache=run({...swash,conditions:[]} as Combatant,foe,CONFIDENT_FINISHER,5);
 assert.ok(!(noPanache.r.route.route==='resolver'&&noPanache.r.route.result.status==='completed'));
 const wrongWeapon=run({...swash,heldWeaponHands:{club:1}} as Combatant,foe,CONFIDENT_FINISHER,5,'club');
 assert.ok(!(wrongWeapon.r.route.route==='resolver'&&wrongWeapon.r.route.result.status==='completed'),'needs an agile or finesse weapon');
 // Unbalancing Finisher: hit and deal damage -> off-guard to the end of your next turn.
 const unbalanced=find('success',swash,foe,UNBALANCING_FINISHER);
 const off=unbalanced.foe.conditions.find(c=>c.name==='Off-Guard');
 assert.deepEqual(off&&[off.durationRounds,off.expiresAt,off.expiresOnId],[2,'end','hero']);
 const unbalancedMiss=find('failure',swash,foe,UNBALANCING_FINISHER);
 assert.ok(!unbalancedMiss.foe.conditions.some(c=>c.name==='Off-Guard'));
 assert.equal(unbalancedMiss.damage,undefined,'Unbalancing Finisher has no failure damage');
 const noFeat=run({...swash,feats:[]} as Combatant,foe,UNBALANCING_FINISHER,5);
 assert.ok(!(noFeat.r.route.route==='resolver'&&noFeat.r.route.result.status==='completed'));
 // Finishing Follow-Through: a finisher kill restores panache.
 const kill=find('success',swash,{...foe,currentHp:1} as Combatant,CONFIDENT_FINISHER);
 assert.equal(kill.foe.currentHp,0);
 assert.ok(kill.hero.conditions.some(c=>c.name==='Panache'&&c.durationRounds===undefined),'panache regained');
 const killNoFeat=find('success',{...swash,feats:[]} as Combatant,{...foe,currentHp:1} as Combatant,CONFIDENT_FINISHER);
 assert.ok(!killNoFeat.hero.conditions.some(c=>c.name==='Panache'));
}
console.log('Swashbuckler finishers: Confident (precision dice, half on failure), Unbalancing off-guard, Finishing Follow-Through, panache spent, attack lock');

// Retreating Finisher: on a failure (not a critical failure) you Step, as a
// free action, to the destination chosen with the request.
import {RETREATING_FINISHER} from '../src/lib/rules/integration/swashbucklerFinishers';
import {pendingCombatPrompt as retreatPrompt,combatPromptDecision as retreatDecision} from '../src/lib/rules/integration/combatPrompt';
{
 const rapier={id:'rapier',name:'Rapier',attackBonus:7,damageDice:1,damageDie:6,damageBonus:2,damageType:'piercing',isRanged:false,reachFt:5,reload:0,traits:['Finesse'],propertyRunes:[],handsRequired:1} as unknown as Combatant['weapons'][number];
 const swash={...hero,x:2,y:2,className:'Swashbuckler',level:2,weapons:[rapier],heldWeaponHands:{rapier:1},conditions:[{name:'Panache'}],feats:[classifyImportedFeat('Retreating Finisher','Class',2)]} as Combatant;
 const foe={...enemy,x:3,y:2,currentHp:100,maxHp:100,ac:15} as Combatant;
 const run=(actor:Combatant,target:Combatant,seed:number,step?:{x:number;y:number})=>{
  const r=dispatchCombatAction(initialCombatantSnapshot([actor,target]),finisherRequest('retreat-'+seed,'hero',RETREATING_FINISHER,'enemy','rapier',step),0,heroTurn,new SeededRandom(seed));
  const degree=r.snapshot.receipts.at(-1)?.events.find(e=>e.type==='check.after'&&e.data.kind==='attack')?.data.degree;
  return {r,degree,hero:r.snapshot.state[0]};
 };
 const find=(want:string,target:Combatant,step?:{x:number;y:number})=>{for(let s=1;s<400;s++){const x=run(swash,target,s,step);if(x.degree===want)return x;}throw Error('No '+want);};
 const failed=find('failure',foe,{x:1,y:2});
 assert.deepEqual([failed.hero.x,failed.hero.y],[1,2],'failure: free Step to the chosen square');
 assert.equal(failed.hero.actionsRemaining,2,'the Step costs no action');
 assert.equal(failed.hero.finisherUsed,true);
 const hit=find('success',foe,{x:1,y:2});
 assert.deepEqual([hit.hero.x,hit.hero.y],[2,2],'no Step on a hit');
 const fumble=find('criticalFailure',{...foe,ac:40} as Combatant,{x:1,y:2});
 assert.deepEqual([fumble.hero.x,fumble.hero.y],[2,2],'no Step on a critical failure');
 const noChoice=find('failure',foe);
 assert.deepEqual([noChoice.hero.x,noChoice.hero.y],[2,2],'no destination, no Step');
 const tooFar=find('failure',foe,{x:0,y:2});
 assert.deepEqual([tooFar.hero.x,tooFar.hero.y],[2,2],'a destination beyond a Step is not taken');
 const onFoe=run(swash,foe,1,{x:3,y:2});
 assert.ok(onFoe.r.route.route==='resolver');
 const wrongAction=dispatchCombatAction(initialCombatantSnapshot([swash,foe]),{...finisherRequest('wrong','hero',CONFIDENT_FINISHER,'enemy','rapier'),choices:{weaponId:'rapier',retreatStep:{x:1,y:2}}},0,heroTurn,new SeededRandom(1));
 assert.ok(!(wrongAction.route.route==='resolver'&&wrongAction.route.result.status==='completed'),'only Retreating Finisher takes a Step choice');
 const noFeat=run({...swash,feats:[]} as Combatant,foe,1,{x:1,y:2});
 assert.ok(!(noFeat.r.route.route==='resolver'&&noFeat.r.route.result.status==='completed'));
}
console.log('Retreating Finisher: chosen free Step on a failure only, legal Step squares only');

// Exploit Blunder (investigator L2 reaction): a creature you Devised a
// Stratagem against on your most recent turn misses you with a Strike; Step.
{
 const investigator={...hero,x:2,y:2,className:'Investigator',level:2,stratagemTargetId:'enemy',feats:[classifyImportedFeat('Exploit Blunder','Class',2)]} as Combatant;
 const foe={...lowAttack,x:3,y:2} as Combatant;
 const attack=(defender:Combatant,seed:number)=>dispatchCombatAction(initialCombatantSnapshot([foe,defender]),strikeRequest('eb-'+seed,'enemy','hero','sword'),0,defensiveGeometry,new SeededRandom(seed));
 let missSeed=-1,hitSeed=-1;
 for(let s=1;s<300&&(missSeed<0||hitSeed<0);s++){
  const r=attack(investigator,s);
  const offered=r.snapshot.pending?.choices.some(c=>c.actionId==='reaction:exploit-blunder');
  const hp=r.snapshot.pending?undefined:r.snapshot.state.find(c=>c.id==='hero')!.currentHp;
  if(offered&&missSeed<0)missSeed=s;
  if(!r.snapshot.pending&&hp!==undefined&&hp<20&&hitSeed<0)hitSeed=s;
 }
 assert.ok(missSeed>0,'offered after a miss');
 assert.ok(hitSeed>0,'a hit offers nothing and settles');
 const pending=attack(investigator,missSeed);
 const choice=pending.snapshot.pending!.choices.find(c=>c.actionId==='reaction:exploit-blunder'&&JSON.parse(c.id)[3]===1&&JSON.parse(c.id)[4]===2)!;
 assert.ok(choice,'one choice per legal Step square');
 const stepped=resumeCombatAction(JSON.parse(JSON.stringify(pending.snapshot)),{id:'eb-r',transactionId:'eb-'+missSeed,windowId:pending.snapshot.pending!.windowId,choiceId:choice.id},pending.snapshot.revision,defensiveGeometry,new SeededRandom(1));
 assert.ok(stepped.route.route==='resolver'&&stepped.route.result.status==='completed',JSON.stringify(stepped.route));
 const after=stepped.snapshot.state.find(c=>c.id==='hero')!;
 assert.deepEqual([after.x,after.y,after.reactionAvailable],[1,2,false]);
 const declined=resumeCombatAction(JSON.parse(JSON.stringify(pending.snapshot)),{id:'eb-d',transactionId:'eb-'+missSeed,windowId:pending.snapshot.pending!.windowId,choiceId:null},pending.snapshot.revision,defensiveGeometry,new SeededRandom(1));
 const stayed=declined.snapshot.state.find(c=>c.id==='hero')!;
 assert.deepEqual([stayed.x,stayed.y,stayed.reactionAvailable],[2,2,true]);
 for(const other of [{...investigator,stratagemTargetId:undefined},{...investigator,stratagemTargetId:'someone-else'},{...investigator,feats:[]},{...investigator,reactionAvailable:false}] as Combatant[])
  assert.ok(!attack(other,missSeed).snapshot.pending?.choices.some(c=>c.actionId==='reaction:exploit-blunder'),'needs the feat, the reaction and this attacker as the stratagem target');
}
console.log('Exploit Blunder: Step reaction after the stratagem target misses, per-square choices, decline');

// Player Feint and Demoralize run on the shared native action: Goading Feint
// (same effect as Overextending Feint), a Hero Point reroll window, and
// Antagonize's Frightened floor that ends on a hostile action.
import {feintRequest,demoralizeRequest} from '../src/lib/rules/integration/ordinaryTacticalActions';
import {overextendingFeintPenalty} from '../src/lib/rules/integration/feintAttackEffects';
import {antagonizeEndOfTurn} from '../src/lib/rules/integration/antagonize';
import {planHostileConditionExpiry,applyHostileConditionExpiry} from '../src/lib/rules/integration/hostileConditionExpiry';
{
 const skills={deception:9,intimidation:9,performance:3} as Combatant['skills'];
 const swash={...hero,className:'Swashbuckler',skills,skillRanks:{deception:2,intimidation:2},languages:['Common'],
  feats:[classifyImportedFeat('Goading Feint','Class',1),classifyImportedFeat('Antagonize','Class',2)],level:2} as Combatant;
 const foe={...lowAttack,perception:2,saves:{fortitude:2,reflex:2,will:2},languages:['Common']} as Combatant;
 const g={...heroTurn,strike:{...heroTurn.strike,outcomeWindows:true}};
 const run=(actor:Combatant,make:(id:string)=>ReturnType<typeof feintRequest>,want:(d:string)=>boolean)=>{
  for(let seed=1;seed<300;seed++){
   const out=dispatchCombatAction(initialCombatantSnapshot([actor,foe]),make('social-'+seed),0,g,new SeededRandom(seed));
   if(out.route.route!=='resolver')throw Error(JSON.stringify(out.route));
   const ev=out.snapshot.receipts.flatMap(r=>r.events).find(e=>e.type==='check.degree'&&(e.data.kind==='feint'||e.data.kind==='demoralize'));
   if(out.route.result.status==='completed'&&ev&&want(String(ev.data.degree)))return {out,ev};
  }
  throw Error('no matching roll');
 };
 // Goading Feint success: -2 to the target's next attack against the swashbuckler, no off-guard.
 const goaded=run(swash,id=>feintRequest(id,'hero','enemy',{overextend:true}),d=>d==='success');
 assert.equal(goaded.ev.data.label,'Goading Feint');
 const after=goaded.out.snapshot.state.find(c=>c.id==='hero')!;
 assert.equal(overextendingFeintPenalty(foe,after),-2,'goading penalty applies');
 assert.equal(after.actionsRemaining,2);
 // A normal Feint from someone without the feat refuses the goading option.
 const plain={...swash,feats:[]} as Combatant;
 const refused=dispatchCombatAction(initialCombatantSnapshot([plain,foe]),feintRequest('plain',plain.id,'enemy',{overextend:true}),0,g,new SeededRandom(1));
 assert.ok(refused.route.route==='resolver'&&refused.route.result.status==='rejected');
 // Hero Point: a failed Feint opens a fortune window; spending rerolls once.
 const lucky={...swash,heroPoints:1} as Combatant;
 let pendingSeed=-1;
 for(let seed=1;seed<300&&pendingSeed<0;seed++){
  const out=dispatchCombatAction(initialCombatantSnapshot([lucky,foe]),feintRequest('hp-'+seed,'hero','enemy'),0,g,new SeededRandom(seed));
  if(!out.snapshot.pending)continue;
  pendingSeed=seed;
  const choice=out.snapshot.pending.choices.find(c=>c.actionId==='fortune:hero-point');
  assert.ok(choice,'Hero Point offered after a failed Feint');
  const done=resumeCombatAction(JSON.parse(JSON.stringify(out.snapshot)),{id:'hp-r',transactionId:'hp-'+seed,windowId:out.snapshot.pending.windowId,choiceId:choice!.id},out.snapshot.revision,g,new SeededRandom(seed+1));
  assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route));
  assert.equal(done.snapshot.state.find(c=>c.id==='hero')!.heroPoints,0,'Hero Point spent');
 }
 assert.ok(pendingSeed>0,'found a failing Feint');
 // Antagonize: Frightened stays at 1 at the end of the target's turn until it acts hostile.
 const scared=run(swash,id=>demoralizeRequest(id,'hero','enemy'),d=>d==='success');
 const target=scared.out.snapshot.state.find(c=>c.id==='enemy')!;
 assert.equal(target.conditions.find(c=>c.name==='Frightened')?.value,1);
 assert.ok(target.conditions.some(c=>c.name==='Antagonized'&&c.sourceId==='hero'));
 assert.equal(antagonizeEndOfTurn(target,scared.out.snapshot.state).floor,1,'floor while antagonized');
 const hostile=planHostileConditionExpiry(scared.out.snapshot.state,'swing','enemy',['hero'],{id:'basic:strike',kind:'basic',name:'Strike'});
 const cleared=hostile.reduce((s,ch)=>applyHostileConditionExpiry(s,ch),scared.out.snapshot.state);
 assert.ok(!cleared.find(c=>c.id==='enemy')!.conditions.some(c=>c.name==='Antagonized'),'hostile action ends Antagonize');
 assert.ok(scared.out.snapshot.state.find(c=>c.id==='hero')!.demoralizedTargetIds?.includes('enemy'),'10-minute Demoralize immunity recorded');
}
console.log('Native player Feint/Demoralize: Goading Feint, Hero Point reroll, Antagonize floor');

// One for All, prepared Aid inside a native Feint, Brandishing Draw, Enjoy
// the Show and After You.
import {oneForAllRequest,enjoyTheShowRequest} from '../src/lib/rules/integration/ordinaryTacticalActions';
import {brandishingDrawRequest} from '../src/lib/rules/integration/basicCombatActions';
import {targetScopedRollModifiers} from '../src/lib/rules/integration/combatConditionModifiers';
import {applyAfterYou,sheetOwnsAfterYou,afterYouEvidence} from '../src/lib/rules/integration/swashbucklerReactions';
{
 const skills={deception:9,intimidation:9,performance:9,diplomacy:12,athletics:3} as Combatant['skills'];
 const swash={...hero,className:'Swashbuckler',skills,skillRanks:{deception:2,performance:2,diplomacy:2},languages:['Common'],level:2,
  feats:[classifyImportedFeat('One for All','Class',1),classifyImportedFeat('Enjoy the Show','Class',2),classifyImportedFeat('After You','Class',2)]} as Combatant;
 const ally={...hero,id:'ally',name:'Ally',x:0,y:1,skills:{deception:7},skillRanks:{deception:2},languages:['Common']} as Combatant;
 const foe={...lowAttack,perception:2,saves:{fortitude:2,reflex:2,will:2},languages:['Common']} as Combatant;
 const g={...heroTurn,strike:{...heroTurn.strike,outcomeWindows:true}};
 // One for All prepares Aid for the ally and marks it.
 const prepared=dispatchCombatAction(initialCombatantSnapshot([swash,ally,foe]),oneForAllRequest('ofa','hero','ally'),0,g,new SeededRandom(3));
 assert.ok(prepared.route.route==='resolver'&&prepared.route.result.status==='completed',JSON.stringify(prepared.route));
 const ready=prepared.snapshot.state.find(c=>c.id==='hero')!;
 assert.equal(ready.preparedAidForId,'ally');
 assert.ok(ready.conditions.some(c=>c.name==='One for All'&&c.vsId==='ally'));
 // On the ally's turn its native Feint rolls the Aid (Diplomacy, bravado) first.
 const allyTurn={...g,strike:{...g.strike,turnOwnerId:'ally'}};
 const fed=dispatchCombatAction(initialCombatantSnapshot(prepared.snapshot.state.map(c=>c.id==='hero'?{...c,actionsRemaining:0}:c)),feintRequest('ally-feint','ally','enemy'),0,allyTurn,new SeededRandom(5));
 assert.ok(fed.route.route==='resolver'&&fed.route.result.status==='completed',JSON.stringify(fed.route));
 const ev=fed.snapshot.receipts.flatMap(r=>r.events).find(e=>e.data.kind==='feint')!;
 assert.equal(typeof ev.data.aidValue,'number','Aid value folded into the Feint');
 const aider=fed.snapshot.state.find(c=>c.id==='hero')!;
 assert.equal(aider.reactionAvailable,false,'Aid spends the reaction');
 assert.equal(aider.preparedAidForId,undefined);
 assert.ok(!aider.conditions.some(c=>c.name==='One for All'));
 assert.equal(aider.conditions.some(c=>c.name==='Panache'),ev.data.aidValue!==-1,'Diplomacy Aid has bravado: panache unless it critically failed');
 // Enjoy the Show: a success gives -1 to the foe's attacks against others only.
 let shown:Combatant|undefined;
 for(let seed=1;seed<300&&!shown;seed++){
  const out=dispatchCombatAction(initialCombatantSnapshot([swash,ally,foe]),enjoyTheShowRequest('show-'+seed,'hero','enemy'),0,g,new SeededRandom(seed));
  assert.ok(out.route.route==='resolver'&&out.route.result.status==='completed',JSON.stringify(out.route));
  const e=out.snapshot.receipts.flatMap(r=>r.events).find(x=>x.data.kind==='enjoy-the-show');
  if(e?.data.degree==='success')shown=out.snapshot.state.find(c=>c.id==='enemy');
 }
 assert.ok(shown,'found a successful Perform');
 assert.deepEqual(targetScopedRollModifiers(shown!,'attack','ally').map(m=>m.value),[-1]);
 assert.deepEqual(targetScopedRollModifiers(shown!,'attack','hero'),[]);
 // Without the feat, Enjoy the Show is refused.
 const plainShow=dispatchCombatAction(initialCombatantSnapshot([{...swash,feats:[]} as Combatant,foe]),enjoyTheShowRequest('show-plain','hero','enemy'),0,g,new SeededRandom(1));
 assert.ok(plainShow.route.route==='resolver'&&plainShow.route.result.status==='rejected');
 // After You: the swashbuckler goes after everyone and gains panache.
 const logs:{actorName:string;summary:string;detail:string}[]=[];
 const ordered=applyAfterYou([{...swash,initiative:30},{...foe,initiative:5}],['hero'],logs);
 assert.equal(ordered.find(c=>c.id==='hero')!.initiative,4);
 assert.ok(ordered.find(c=>c.id==='hero')!.conditions.some(c=>c.name==='Panache'&&!c.durationRounds));
 assert.equal(applyAfterYou([{...swash,feats:[],initiative:30} as Combatant,foe],['hero'],[]).find(c=>c.id==='hero')!.initiative,30);
 // The start-of-combat choice is recorded with the start seed so replay matches.
 assert.ok(sheetOwnsAfterYou(swash as unknown as {className:string;level:number;feats:{category:string;level:number;name:string}[]}));
 assert.deepEqual(afterYouEvidence(['b','a','b']),{afterYou:['a','b']});
 assert.deepEqual(afterYouEvidence([]),{});
 assert.ok(validEncounterStartEvidence({algorithm:'mulberry32-v1',seed:3,afterYou:['a','b']}));
 assert.ok(validEncounterStartEvidence({algorithm:'mulberry32-v1',seed:3}));
 assert.ok(!validEncounterStartEvidence({algorithm:'mulberry32-v1',seed:3,afterYou:[]}));
 assert.ok(!validEncounterStartEvidence({algorithm:'mulberry32-v1',seed:3,afterYou:['b','a']}));
 assert.ok(!validEncounterStartEvidence({algorithm:'mulberry32-v1',seed:3,other:1}));
}
// Brandishing Draw: draw, then Strike or a finisher with the drawn weapon.
{
 const rapier={id:'rapier',name:'Rapier',attackBonus:9,damageDice:1,damageDie:6,damageBonus:2,damageType:'piercing',isRanged:false,reachFt:5,reload:0,traits:['Deadly d8','Disarm','Finesse'],propertyRunes:[],handsRequired:1} as unknown as Combatant['weapons'][number];
 const swash={...hero,className:'Swashbuckler',level:2,weapons:[rapier],heldWeaponHands:{},freeHands:2,feats:[classifyImportedFeat('Brandishing Draw','Class',2)]} as Combatant;
 const drawn=dispatchCombatAction(initialCombatantSnapshot([swash,lowAttack]),brandishingDrawRequest('bd-1','hero','enemy','rapier'),0,heroTurn,new SeededRandom(7));
 assert.ok(drawn.route.route==='resolver'&&drawn.route.result.status==='completed',JSON.stringify(drawn.route));
 const after=drawn.snapshot.state.find(c=>c.id==='hero')!;
 assert.equal(after.heldWeaponHands?.rapier,1,'weapon drawn');
 assert.equal(after.attacksThisTurn,1,'Strike made');
 assert.equal(after.actionsRemaining,2,'one action total');
 // The finisher option needs panache and spends it.
 const noPanache=dispatchCombatAction(initialCombatantSnapshot([swash,lowAttack]),brandishingDrawRequest('bd-2','hero','enemy','rapier',CONFIDENT_FINISHER),0,heroTurn,new SeededRandom(7));
 assert.ok(noPanache.route.route==='resolver'&&noPanache.route.result.status==='rejected');
 const panache={...swash,conditions:[{name:'Panache'}]} as Combatant;
 const finished=dispatchCombatAction(initialCombatantSnapshot([panache,lowAttack]),brandishingDrawRequest('bd-3','hero','enemy','rapier',CONFIDENT_FINISHER),0,heroTurn,new SeededRandom(7));
 assert.ok(finished.route.route==='resolver'&&finished.route.result.status==='completed',JSON.stringify(finished.route));
 const fin=finished.snapshot.state.find(c=>c.id==='hero')!;
 assert.ok(fin.finisherUsed&&!fin.conditions.some(c=>c.name==='Panache'),'finisher spent panache');
 // Without the feat, no Brandishing Draw.
 const plain=dispatchCombatAction(initialCombatantSnapshot([{...swash,feats:[]} as Combatant,lowAttack]),brandishingDrawRequest('bd-4','hero','enemy','rapier'),0,heroTurn,new SeededRandom(7));
 assert.ok(plain.route.route==='resolver'&&plain.route.result.status==='rejected');
}
// Brandishing Draw into Retreating Finisher keeps the finisher's free Step on a failure.
{
 const rapier={id:'rapier',name:'Rapier',attackBonus:7,damageDice:1,damageDie:6,damageBonus:2,damageType:'piercing',isRanged:false,reachFt:5,reload:0,traits:['Finesse'],propertyRunes:[],handsRequired:1} as unknown as Combatant['weapons'][number];
 const swash={...hero,x:2,y:2,className:'Swashbuckler',level:2,weapons:[rapier],heldWeaponHands:{},freeHands:2,conditions:[{name:'Panache'}],feats:[classifyImportedFeat('Brandishing Draw','Class',2),classifyImportedFeat('Retreating Finisher','Class',2)]} as Combatant;
 const foe={...enemy,x:3,y:2,currentHp:100,maxHp:100,ac:15} as Combatant;
 const run=(seed:number,step?:{x:number;y:number})=>{
  const r=dispatchCombatAction(initialCombatantSnapshot([swash,foe]),brandishingDrawRequest('bd-retreat-'+seed,'hero','enemy','rapier',RETREATING_FINISHER,step),0,heroTurn,new SeededRandom(seed));
  const degree=r.snapshot.receipts.at(-1)?.events.find(e=>e.type==='check.after'&&e.data.kind==='attack')?.data.degree;
  return {r,degree,hero:r.snapshot.state.find(c=>c.id==='hero')!};
 };
 const find=(want:string,step?:{x:number;y:number})=>{for(let s=1;s<400;s++){const x=run(s,step);if(x.degree===want)return x;}throw Error('No '+want);};
 const failed=find('failure',{x:1,y:2});
 assert.ok(failed.r.route.route==='resolver'&&failed.r.route.result.status==='completed',JSON.stringify(failed.r.route));
 assert.deepEqual([failed.hero.x,failed.hero.y],[1,2],'failure: free Step to the chosen square');
 assert.equal(failed.hero.heldWeaponHands?.rapier,1,'weapon drawn');
 assert.equal(failed.hero.actionsRemaining,2,'one action, the Step is free');
 const hit=find('success',{x:1,y:2});
 assert.deepEqual([hit.hero.x,hit.hero.y],[2,2],'no Step on a hit');
 // Interactive play: after the failure the player picks the Step square.
 const live={...heroTurn,strike:{...heroTurn.strike,outcomeWindows:true}};
 let asked=false;
 for(let seed=1;seed<400;seed++){
  const req=finisherRequest('retreat-ask-'+seed,'hero',RETREATING_FINISHER,'enemy','rapier');
  const r=dispatchCombatAction(initialCombatantSnapshot([{...swash,heldWeaponHands:{rapier:1}} as Combatant,foe]),req,0,live,new SeededRandom(seed));
  const prompt=retreatPrompt(r.snapshot);
  if(!prompt?.choices.some(c=>/^Step to square/.test(c.label)))continue;
  assert.ok(prompt.choices.length>1&&prompt.choices.every(c=>/^Step to square/.test(c.label)));
  const pick=prompt.choices.find(c=>c.label==='Step to square 2, 2')??prompt.choices[0];
  const done=resumeCombatAction(r.snapshot,retreatDecision(prompt,pick.id),r.snapshot.revision,live,new SeededRandom(seed)).snapshot;
  const [x,y]=pick.label.replace('Step to square ','').split(', ').map(n=>Number(n)-1);
  const h=done.state.find(c=>c.id==='hero')!;
  assert.deepEqual([h.x,h.y],[x,y],'the chosen square');
  asked=true;break;
 }
 assert.ok(asked,'a failure asks for the Step square');
}
console.log('One for All Aid, Enjoy the Show, After You, Brandishing Draw (Strike and finisher)');

// Underhanded Assault: Sneak (rolling as though hidden, -2) up to a foe next
// to an ally, then a melee Strike only if the Stealth check succeeds.
import {underhandedAssaultRequest} from '../src/lib/rules/integration/underhandedAssault';
{
 const rogue={...hero,className:'Rogue',level:2,skills:{stealth:8},skillRanks:{stealth:2},perception:5,feats:[classifyImportedFeat('Underhanded Assault','Class',2)],weapons:[{...hero.weapons[0],attackBonus:30}]} as Combatant;
 const sneakTurn={...heroTurn,movementConsequences:{encounterLevel:1,hazardsDisabled:true,turnOwnerId:'hero'}};
 const foe={...enemy,x:3,y:0,currentHp:100,maxHp:100,ac:10,perception:0} as Combatant,ally={...hero,id:'ally',name:'Ally',x:4,y:0} as Combatant;
 const run=(seed:number,actor=rogue,target=foe,friends=[ally])=>dispatchCombatAction(initialCombatantSnapshot([actor,target,...friends]),underhandedAssaultRequest('ua-'+seed,{actorId:'hero',targetId:'enemy',weaponId:actor.weapons[0].id,x:2,y:0}),0,sneakTurn,new SeededRandom(seed));
 const degree=(r:ReturnType<typeof run>)=>((r.snapshot.receipts.at(-1)?.events.find(e=>e.data.kind==='movement-secret')?.data.rows as {observerId:string;degree:string}[]|undefined)??[]).find(x=>x.observerId==='enemy')?.degree;
 let success,failure;
 for(let s=1;s<200&&(!success||!failure);s++){const r=run(s),d=degree(r);if(d==='success'||d==='criticalSuccess')success??=r;if(d==='failure'||d==='criticalFailure')failure??=r;}
 assert.ok(success&&failure,'both outcomes reachable');
 assert.ok(success.route.route==='resolver'&&success.route.result.status==='completed',JSON.stringify(success.route));
 const [me,struck]=success.snapshot.state;
 assert.deepEqual([me.x,me.y],[2,0],'Sneaked up');
 assert.ok(struck.currentHp<100,'success: Strike at the end of the Sneak');
 assert.equal(me.actionsRemaining,1);
 assert.equal(failure.snapshot.state[1].currentHp,100,'failure: no Strike');
 const lonely=run(1,rogue,foe,[]);
 assert.ok(lonely.route.route==='resolver'&&lonely.route.result.status==='rejected','needs an ally next to the foe');
 const plain=run(1,{...rogue,feats:[]} as Combatant);
 assert.ok(plain.route.route==='resolver'&&plain.route.result.status==='rejected','needs the feat');
}
console.log('Underhanded Assault: Sneak as though hidden, Strike on a success only');

// Shared Stratagem (investigator L2): a hit using the stratagem roll makes the
// target off-guard to one designated ally's next attack.
{
 const investigator={...hero,className:'Investigator',level:2,devisedTargetId:'enemy',devisedRoll:19,stratagemTargetId:'enemy',feats:[classifyImportedFeat('Shared Stratagem','Class',2)]} as Combatant;
 const foe={...lowAttack,x:1,y:0,currentHp:200,maxHp:200} as Combatant;
 const near={...hero,id:'ally-near',x:2,y:0,feats:[]} as Combatant,far={...hero,id:'ally-far',x:5,y:5,feats:[]} as Combatant;
 const g={...defensiveGeometry,strike:{...defensiveGeometry.strike,turnOwnerId:'hero'}};
 const run=(inv:Combatant,choices:Record<string,string>={})=>{
  const r=dispatchCombatAction(initialCombatantSnapshot([inv,foe,near,far]),{...strikeRequest('shared-stratagem','hero','enemy','sword'),choices:{weaponId:'sword',...choices}},0,g,new SeededRandom(3));
  assert.ok(r.route.route==='resolver'&&r.route.result.status==='completed',JSON.stringify(r.route).slice(0,400));
  return r.snapshot.state;
 };
 const marked=(s:readonly Combatant[],id:string)=>!!s.find(c=>c.id===id)!.sourceScopedEffects?.some(e=>e.sourceId==='feats:N4wCUZH2KG6FoGqh'&&e.targetId==='enemy');
 const auto=run(investigator);
 assert.ok(marked(auto,'ally-near')&&!marked(auto,'ally-far'),'defaults to the ally nearest the target');
 const chosen=run(investigator,{sharedAllyId:'ally-far'});
 assert.ok(marked(chosen,'ally-far')&&!marked(chosen,'ally-near'));
 const plain=run({...investigator,feats:[]});
 assert.ok(!marked(plain,'ally-near'));
 const undevised=run({...investigator,devisedTargetId:undefined,devisedRoll:undefined} as Combatant);
 assert.ok(!marked(undevised,'ally-near'));
 // The ally's next attack against the target consumes it.
 const after=dispatchCombatAction({...initialCombatantSnapshot(auto),state:auto},strikeRequest('ally-follow','ally-near','enemy','sword'),0,{...g,strike:{...g.strike,turnOwnerId:'ally-near'}},new SeededRandom(5));
 assert.ok(!marked(after.snapshot.state,'ally-near'));
}
console.log('Shared Stratagem: stratagem hit marks the designated ally, consumed by its next attack');
// Strategic Assessment (investigator L4): the first stratagem hit on a creature reveals one fact.
{
 const {getEnemyKnowledge}=await import('../src/lib/rules/combat/enemyDeduction');
 const {assessmentFacts}=await import('../src/lib/rules/integration/strategicAssessment');
 const investigator={...hero,className:'Investigator',level:4,devisedTargetId:'enemy',devisedRoll:19,stratagemTargetId:'enemy',feats:[{...classifyImportedFeat('Strategic Assessment','Class',4),category:'Class'}]} as Combatant;
 const foe={...lowAttack,x:1,y:0,currentHp:200,maxHp:200,weaknesses:[{type:'fire',value:5},{type:'cold',value:2}],resistances:[],immunities:[],saves:{fortitude:8,reflex:5,will:6}} as Combatant;
 assert.deepEqual(assessmentFacts(foe).map(f=>f.kind),['weakness','lowest-save']);
 const g={...defensiveGeometry,strike:{...defensiveGeometry.strike,turnOwnerId:'hero'}};
 const run=(inv:Combatant,state:Combatant[]=[inv,foe],id='assess')=>{
  const r=dispatchCombatAction({...initialCombatantSnapshot(state),state},{...strikeRequest(id,'hero','enemy','sword'),choices:{weaponId:'sword'}},0,g,new SeededRandom(3));
  assert.ok(r.route.route==='resolver'&&r.route.result.status==='completed',JSON.stringify(r.route).slice(0,400));
  return r.snapshot.state;
 };
 const after=run(investigator),intel=getEnemyKnowledge(after.find(c=>c.id==='enemy')!);
 assert.ok(intel.knownWeaknesses.some(k=>k.type==='fire'&&k.value===5)||intel.knownLowestSave!==undefined,'one fact revealed');
 assert.deepEqual(intel.strategicAssessmentByIds,['hero']);
 const plain=getEnemyKnowledge(run({...investigator,feats:[]}).find(c=>c.id==='enemy')!);
 assert.ok(!plain.knownWeaknesses.length&&plain.knownLowestSave===undefined,'needs the feat');
 const again=run({...after.find(c=>c.id==='hero')!,devisedTargetId:'enemy',devisedRoll:19} as Combatant,[{...after.find(c=>c.id==='hero')!,devisedTargetId:'enemy',devisedRoll:19,attacksThisTurn:0,actionsRemaining:3} as Combatant,after.find(c=>c.id==='enemy')!],'assess-2');
 assert.deepEqual(getEnemyKnowledge(again.find(c=>c.id==='enemy')!).strategicAssessmentByIds,['hero'],'only the first hit');
}
console.log('Strategic Assessment: first stratagem hit reveals one applicable fact');

// Person of Interest (investigator L2): mark a creature outside the
// investigation for 1 minute; one mark at a time.
import {personOfInterestRequest,personOfInterestMarked,PERSON_OF_INTEREST_MARK} from '../src/lib/rules/integration/personOfInterest';
{
 const investigator={...hero,className:'Investigator',level:2,feats:[classifyImportedFeat('Person of Interest','Class',2)]} as Combatant;
 const foe={...lowAttack,x:1,y:0} as Combatant,other={...lowAttack,id:'enemy-2',x:3,y:0} as Combatant;
 const g={...defensiveGeometry,strike:{...defensiveGeometry.strike,turnOwnerId:'hero'}};
 const ok=(r:ReturnType<typeof dispatchCombatAction>)=>r.route.route==='resolver'&&r.route.result.status==='completed';
 const first=dispatchCombatAction(initialCombatantSnapshot([investigator,foe,other]),personOfInterestRequest('poi','hero','enemy'),0,g,new SeededRandom(1));
 assert.ok(ok(first),JSON.stringify(first.route).slice(0,400));
 const target=first.snapshot.state.find(c=>c.id==='enemy')!;
 assert.ok(personOfInterestMarked(investigator,target));
 assert.equal(target.conditions.find(c=>c.name===PERSON_OF_INTEREST_MARK)?.durationRounds,10,'1 minute');
 assert.equal(first.snapshot.state.find(c=>c.id==='hero')!.actionsRemaining,investigator.actionsRemaining-1);
 assert.ok(!ok(dispatchCombatAction(first.snapshot,personOfInterestRequest('poi-2','hero','enemy-2'),first.snapshot.revision,g,new SeededRandom(1))),'one mark at a time');
 assert.ok(!ok(dispatchCombatAction(initialCombatantSnapshot([{...investigator,feats:[]},foe]),personOfInterestRequest('poi-3','hero','enemy'),0,g,new SeededRandom(1))),'needs the feat');
}
console.log('Person of Interest: marks one creature for 1 minute');

// Champion's reaction in the native Strike damage window.
{
 const foe={...lowAttack,weapons:[{...lowAttack.weapons[0],attackBonus:30}],currentHp:100,maxHp:100} as Combatant;
 const ally={...hero,currentHp:100,maxHp:100,ac:10} as Combatant;
 const champ=(cause:string)=>({...hero,id:'champ',name:'Champ',x:1,y:1,level:3,className:'Champion',hasChampionsReaction:true,championCause:cause,currentHp:50,maxHp:50} as Combatant);
 const run=(c:Combatant,accept:boolean,seed=4)=>{
  const request=strikeRequest('champion-'+c.championCause+'-'+accept,'enemy','hero','sword');
  const pending=dispatchCombatAction(initialCombatantSnapshot([foe,ally,c]),request,0,defensiveGeometry,new SeededRandom(seed));
  const choice=pending.snapshot.pending?.choices.find(x=>x.actionId==='reaction:champions-reaction');
  assert.ok(choice,'offered: '+JSON.stringify(pending.route).slice(0,300));
  const done=resumeCombatAction(JSON.parse(JSON.stringify(pending.snapshot)),{id:'champion-response',transactionId:request.id,windowId:pending.snapshot.pending!.windowId,choiceId:accept?choice!.id:null},pending.snapshot.revision,defensiveGeometry,new SeededRandom(seed));
  assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route).slice(0,400));
  const s=done.snapshot.state;
  return {ally:s.find(a=>a.id==='hero')!,champ:s.find(a=>a.id==='champ')!,foe:s.find(a=>a.id==='enemy')!};
 };
 // Retributive Strike: resistance level+2 and a Strike against the foe in reach.
 const justice=run(champ('justice'),true),plain=run(champ('justice'),false);
 assert.equal(justice.champ.reactionAvailable,false);assert.equal(plain.champ.reactionAvailable,true);
 assert.ok(justice.ally.currentHp-plain.ally.currentHp===Math.min(5,100-plain.ally.currentHp),'resistance 5 against the triggering damage '+JSON.stringify([justice.ally.currentHp,plain.ally.currentHp,justice.champ.reactionAvailable]));
 assert.ok(justice.foe.currentHp<100,'Retributive Strike hit the foe');
 // Glimpse of Redemption: the foe refuses (damage still gets through) and is Enfeebled 2.
 const redemption=run(champ('redemption'),true);
 assert.ok(redemption.foe.conditions.some(c=>c.name==='Enfeebled'&&c.value===2));
 // Player Core 2 champion feats change the reaction through its bound choice.
 const feat=(name:string)=>({id:'feat:'+name,name,category:'Class' as const,level:1,summary:'',ruleStatus:'automated' as const});
 const withFeat=(c:Combatant,name:string,extra:Partial<Combatant>={})=>({...c,feats:[feat(name)],...extra}) as Combatant;
 const runVariant=(c:Combatant,pick:(id:string)=>boolean,seed=4,targetId='hero',who:Combatant[]=[foe,ally])=>{
  const request=strikeRequest('champion-variant-'+c.championCause+'-'+c.x+'-'+c.weapons[0]?.id,'enemy',targetId,'sword');
  const pending=dispatchCombatAction(initialCombatantSnapshot([...who,c]),request,0,defensiveGeometry,new SeededRandom(seed));
  const choices=pending.snapshot.pending?.choices.filter(x=>x.actionId==='reaction:champions-reaction')??[];
  const choice=choices.find(x=>pick(x.id));
  assert.ok(choice,'variant offered '+c.championCause+': '+JSON.stringify(choices.map(x=>x.id))+JSON.stringify(pending.snapshot.pending?.choices.map(x=>x.actionId)));
  const done=resumeCombatAction(JSON.parse(JSON.stringify(pending.snapshot)),{id:'champion-variant-response',transactionId:request.id,windowId:pending.snapshot.pending!.windowId,choiceId:choice!.id},pending.snapshot.revision,defensiveGeometry,new SeededRandom(seed));
  assert.ok(done.route.route==='resolver'&&done.route.result.status==='completed',JSON.stringify(done.route).slice(0,400));
  const st=done.snapshot.state;
  return {choices,ally:st.find(a=>a.id==='hero')!,champ:st.find(a=>a.id==='champ')!,foe:st.find(a=>a.id==='enemy')!};
 };
 // Weight of Guilt: Stupefied 2 instead of Enfeebled 2.
 const guilt=runVariant(withFeat(champ('redemption'),'Weight of Guilt'),id=>id.includes('"stupefied"'));
 assert.ok(guilt.foe.conditions.some(c=>c.name==='Stupefied'&&c.value===2)&&!guilt.foe.conditions.some(c=>c.name==='Enfeebled'));
 assert.equal(runVariant(champ('redemption'),()=>true).choices.length,1,'no Weight of Guilt option without the feat');
 // Iron Repercussions: a refused Iron Command deals persistent mental damage instead.
 const iron=runVariant(withFeat(champ('obedience'),'Iron Repercussions'),id=>id.includes('"persistent"'),4,'champ');
 const kneeled=iron.foe.conditions.some(c=>c.name==='Prone');
 assert.ok(kneeled||iron.foe.conditions.some(c=>c.name==='Persistent Damage'&&c.damageType==='mental'&&c.damageFormula==='1d6'),'persistent mental on refusal');
 if(!kneeled)assert.equal(iron.foe.currentHp,100,'no immediate mental damage');
 // Nimble Reprisal: Step so the foe 10 feet away is in reach, then Retributive Strike.
 const stepper=withFeat(champ('justice'),'Nimble Reprisal',{x:3,y:1});
 const stepped=runVariant(stepper,id=>id.includes('"step"'));
 assert.ok(Math.max(Math.abs(stepped.champ.x-1),Math.abs(stepped.champ.y))===1&&stepped.champ.x===2,'stepped next to the foe '+JSON.stringify([stepped.champ.x,stepped.champ.y]));
 assert.ok(stepped.foe.currentHp<100,'melee Retributive Strike after the Step');
 assert.ok(!runVariant({...stepper,feats:[]} as Combatant,()=>true).choices.some(x=>x.id.includes('"step"')),'no Step without the feat');
 // Liberating Step: resistance, then the ally's optional safe Step away from the foe.
 const spaced=[{...foe,x:2,y:2},{...ally,x:3,y:2}] as Combatant[];
 const freed=runVariant({...champ('liberation'),x:3,y:3} as Combatant,id=>id.includes('"retreat"'),4,'hero',spaced);
 assert.equal(freed.champ.reactionAvailable,false);
 assert.ok(freed.ally.x===4,'ally stepped away '+JSON.stringify([freed.ally.x,freed.ally.y]));
 const stayed=runVariant({...champ('liberation'),x:3,y:3} as Combatant,id=>!id.includes('"retreat"'),4,'hero',spaced);
 assert.ok(stayed.ally.x===3&&stayed.ally.y===2,'no Step without opting in');
 assert.ok(stayed.ally.currentHp>=88,'Liberating Step resistance');
 // Nimble Reprisal: a ranged Retributive Strike against a foe out of reach.
 const bow={...hero.weapons[0],id:'bow',name:'Bow',isRanged:true,rangeIncrementFt:60,reload:0,traits:[]} as (typeof hero.weapons)[number];
 const archer=withFeat(champ('justice'),'Nimble Reprisal',{x:3,y:1,weapons:[bow]});
 const shot=runVariant(archer,()=>true);
 assert.equal(shot.champ.reactionAvailable,false);
 assert.ok(shot.foe.currentHp<100,'ranged Retributive Strike');
 assert.equal(runVariant({...archer,feats:[]} as Combatant,()=>true).foe.currentHp,100,'no ranged Retributive Strike without the feat');
 // Out of range: no offer.
 const far={...champ('justice'),x:7,y:7} as Combatant;
 const r=dispatchCombatAction(initialCombatantSnapshot([foe,ally,far]),strikeRequest('champion-far','enemy','hero','sword'),0,defensiveGeometry,new SeededRandom(4));
 assert.ok(!r.snapshot.pending?.choices.some(x=>x.actionId==='reaction:champions-reaction'));
}
console.log("Champion's reaction: native damage window, resistance, Retributive Strike, Glimpse of Redemption, Weight of Guilt, Iron Repercussions, Nimble Reprisal, Liberating Step follow-up");

// Clever Gambit (rogue L2 Mastermind reaction): a damaging critical Strike on
// a creature you identified with Recall Knowledge; Step or Stride, ignoring
// the triggering creature's reactions. The player picks the square.
{
 const {applyRecallResult,identifiedByRecall}=await import('../src/lib/rules/combat/recallKnowledge');
 const {geometry:baseGeometry}=await import('./rules-atomic-strike.core-reactions-checkpoints.cases');
 const g={...baseGeometry,strike:{...baseGeometry.strike,turnOwnerId:'hero',defensiveWindows:true}};
 const rogue={...hero,x:2,y:2,className:'Rogue',playerSubclass:'Mastermind',level:2,weapons:[{...hero.weapons[0],attackBonus:30}],feats:[classifyImportedFeat('Clever Gambit','Class',2)]} as Combatant;
 const foe={...lowAttack,x:3,y:2,currentHp:200,maxHp:200,hasReactiveStrike:true} as Combatant;
 const success={settledDegree:'success',applyToIntel:(i:unknown)=>i} as never;
 const identified=applyRecallResult([rogue,foe],rogue.id,foe,success);
 assert.ok(identifiedByRecall(identified.find(c=>c.id==='enemy'),rogue.id),'a successful Recall Knowledge identifies the creature');
 assert.ok(!identifiedByRecall(applyRecallResult([rogue,foe],rogue.id,foe,{settledDegree:'failure',applyToIntel:(i:unknown)=>i} as never).find(c=>c.id==='enemy'),rogue.id),'a failure does not');
 const strike=(state:Combatant[],seed:number)=>dispatchCombatAction(initialCombatantSnapshot(state),strikeRequest('cg-'+seed,'hero','enemy','sword'),0,g,new SeededRandom(seed));
 let critSeed=-1;
 for(let s=1;s<300&&critSeed<0;s++){const r=strike(identified,s);if(r.snapshot.pending?.choices.some(c=>c.actionId==='reaction:clever-gambit'))critSeed=s;}
 assert.ok(critSeed>0,'offered after a damaging critical hit');
 const pending=strike(identified,critSeed);
 const choices=pending.snapshot.pending!.choices.filter(c=>c.actionId==='reaction:clever-gambit');
 assert.ok(choices.some(c=>JSON.parse(c.id)[3]==='step')&&choices.some(c=>JSON.parse(c.id)[3]==='stride'),'Step and Stride squares are offered');
 // Moving away from the foe would normally provoke its Reactive Strike; the triggering creature can't react.
 const far=choices.find(c=>JSON.parse(c.id)[3]==='stride'&&JSON.parse(c.id)[4]===0&&JSON.parse(c.id)[5]===2)!;
 assert.ok(far,'a Stride away is offered');
 const moved=resumeCombatAction(JSON.parse(JSON.stringify(pending.snapshot)),{id:'cg-r',transactionId:'cg-'+critSeed,windowId:pending.snapshot.pending!.windowId,choiceId:far.id},pending.snapshot.revision,g,new SeededRandom(1));
 assert.ok(moved.route.route==='resolver'&&moved.route.result.status==='completed',JSON.stringify(moved.route));
 const after=moved.snapshot.state.find(c=>c.id==='hero')!;
 assert.deepEqual([after.x,after.y,after.reactionAvailable],[0,2,false]);
 const declined=resumeCombatAction(JSON.parse(JSON.stringify(pending.snapshot)),{id:'cg-d',transactionId:'cg-'+critSeed,windowId:pending.snapshot.pending!.windowId,choiceId:null},pending.snapshot.revision,g,new SeededRandom(1));
 assert.deepEqual([declined.snapshot.state.find(c=>c.id==='hero')!.x,declined.snapshot.state.find(c=>c.id==='hero')!.reactionAvailable],[2,true]);
 for(const other of [[rogue,foe],[{...rogue,feats:[]},identified[1]],[{...rogue,playerSubclass:'Thief'},identified[1]],[{...rogue,reactionAvailable:false},identified[1]]] as Combatant[][])
  assert.ok(!strike(other,critSeed).snapshot.pending?.choices.some(c=>c.actionId==='reaction:clever-gambit'),'needs identification, the feat, the Mastermind racket and a reaction');
}
console.log('Clever Gambit: identified by Recall Knowledge, critical damaging Strike, chosen Step or Stride free of the target\'s reactions');

{
 const agile=classifyImportedFeat('Agile Maneuvers','Class',6);
 const swash={...hero,level:6,className:'Swashbuckler',feats:[agile],conditions:[{name:'Panache'}]} as Combatant;
 const weapon={...hero.weapons[0],traits:['Agile']};
 assert.equal(computeMAP(2,weapon.traits,false,athleticsMapCandidates(swash,weapon)),-6);
 assert.equal(computeMAP(1,[],false,athleticsMapCandidates(swash,{...weapon,traits:[]})),-4);
 assert.equal(computeMAP(2,weapon.traits,false,athleticsMapCandidates({...swash,conditions:[]},weapon)),-8);
 assert.equal(athleticsMapCandidates({...swash,level:5},weapon).length,0);
 assert.equal(athleticsMapCandidates({...swash,feats:[{...agile,publishedFeatSourceId:'feats:wrong'}]},weapon).length,0);
}
