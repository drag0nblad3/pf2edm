import {wispGoDarkRequest} from '../src/lib/rules/integration/wispAbilities';
import {ownsWispGoDark} from '../src/lib/rules/integration/wispVisibility';
import assert from 'node:assert/strict';
import {instantiateCreature} from '../src/lib/bestiary';
import {buildTileMap,initializeCombatants} from '../src/lib/combatEngine';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {decideEnemyAction} from '../src/lib/rules/combat/enemyAI';
import {nativeEnemyDecisionRequest} from '../src/lib/rules/integration/enemyDecisionRequest';
import {chooseNativeEnemyActivity,routeNativeDamageRequest} from '../src/lib/rules/integration/nativeDamageRequest';
import {dispatchCombatAction,initialCombatantSnapshot,moveRequest,resumeCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {combatPromptDecision,pendingCombatPrompt} from '../src/lib/rules/integration/combatPrompt';
import {authoredChargeRequest,chooseAuthoredCharge} from '../src/lib/rules/integration/suddenCharge';
import {TRAIL_STRIDE} from '../src/lib/rules/integration/trailStride';
import {planExpelWater,waterInLungs} from '../src/lib/rules/integration/waterInLungs';
import {reconcileAquaticBreath} from '../src/lib/rules/integration/aquaticBreath';
import {endTurnRequest,executeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import {loadEncounterCheckpoint,saveEncounterCheckpoint} from '../src/lib/rules/integration/encounterCheckpoint';
import {publishedMonsterSaveCandidates,routePublishedMonsterSave} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import type {Combatant,CombatEncounterData} from '../src/types/pf2e';
import {guardTarget} from './monster-rules.guard-watcher-and-stalker.cases';

function board(compendiumId:string){
 const encounter={id:'shore',title:'Shore',gridWidth:30,gridHeight:30,ambientLight:'bright',terrainTiles:[],pcSpawns:[],flagEffects:[],enemies:[instantiateCreature({compendiumId,id:'beast',spawnX:10,spawnY:10})]} as unknown as CombatEncounterData;
 const tileMap=buildTileMap([]),me={...initializeCombatants([],encounter,[]).find(c=>c.side==='enemy')!,x:10,y:10,zFt:0,actionsRemaining:3} as Combatant;
 const foe=(id:string,x:number,y:number,over:Partial<Combatant>={}):Combatant=>({...guardTarget,id,name:id,side:'pc',x,y,zFt:0,ac:5,currentHp:900,maxHp:900,conditions:[],reactionAvailable:false,immunities:[],resistances:[],weaknesses:[],aquaticBreathing:'air',playerAttributes:{str:0,dex:0,con:1,int:0,wis:0,cha:0},...over}) as Combatant;
 const strike=(over:object={})=>({encounter,tileMap,lightSources:[],darknessZones:[],round:1,turnOwnerId:me.id,nowSeconds:0,defensiveWindows:true,outcomeWindows:true,...over}) as never;
 const geometry=(over:object={})=>({encounter,tileMap,strike:strike(over)}) as never;
 const decide=(people:readonly Combatant[],self=me)=>decideEnemyAction(self,[self,...people],encounter,tileMap,1,[],[],geometry(),()=>.5);
 return {encounter,tileMap,me,foe,strike,geometry,decide};
}
const roundTrip=(b:ReturnType<typeof board>,snapshot:unknown,receipts:number)=>{
 const roots=new Map([[b.me.id,b.me.monsterSaveRoot!]]),store=new Map<string,string>(),storage={getItem:(k:string)=>store.get(k)??null,setItem:(k:string,v:string)=>{store.set(k,v);},removeItem:(k:string)=>{store.delete(k);}};
 const value={version:1,identity:'shore',snapshot,ownerId:b.me.id,round:1,sequence:3,presentedReceipts:receipts,lightSources:[],darknessZones:[],logs:[],consumablesUsedByPc:{},adjudicationNotes:[],outcome:'active'} as never;
 saveEncounterCheckpoint(storage as never,'k',value,roots,undefined,undefined,undefined,undefined,undefined,b.encounter);
 return loadEncounterCheckpoint(storage as never,'k','shore',roots,undefined,undefined,undefined,undefined,undefined,b.encounter).status;
};

let braked=0;
{ // Drown: the lungs fill, only coughing is left, and air runs out a round at a time.
 const b=board('pathfinder-monster-core:UMlGhyoHMvhVW6kv'),weak={fortitude:12,reflex:0,will:0},prey=b.foe('prey',14,10,{level:8,saves:weak}),fish=b.foe('fish',14,11,{level:8,saves:weak,aquaticBreathing:'amphibious'});
 const aim=(targets:Combatant[])=>chooseNativeEnemyActivity(initialCombatantSnapshot([b.me,...targets]),b.me.id,'drown',b.strike());
 assert.notDeepEqual([aim([fish])?.actionId.includes('/drown'),aim([fish])?.targetIds],[true,['fish']],'nobody who breathes water');
 const request={...aim([prey])!,id:'flood',actionId:'monster-save:pathfinder-monster-core:UMlGhyoHMvhVW6kv/drown',targetIds:['prey'],choices:undefined};
 delete (request as {choices?:unknown}).choices;
 const run=routeNativeDamageRequest(initialCombatantSnapshot([b.me,prey]),request,b.strike(),{next:()=>.3})!.route;
 assert.ok(run.kind==='native'&&run.result.status==='completed',JSON.stringify(run).slice(0,300));
 const state=run.result.snapshot.state,drowning=state.find(c=>c.id==='prey')!;
 assert.deepEqual([waterInLungs(drowning)?.spellDC,drowning.aquaticBreath?.remaining,drowning.conditions.some(c=>c.name==='Unconscious')],[26,6,false]);
 assert.equal(roundTrip(b,run.result.snapshot,run.result.snapshot.receipts.length),'loaded');
 // It may do nothing else, not even walk off.
 const mine=state.map(c=>c.id==='prey'?{...c,actionsRemaining:3}:c);
 assert.notEqual(dispatchCombatAction(initialCombatantSnapshot(mine),moveRequest('flee','prey','stride',15,10),0,b.geometry({turnOwnerId:'prey'}),{next:()=>.5}).snapshot.receipts.at(-1)?.status,'completed');
 const breathe=(c:Combatant)=>reconcileAquaticBreath(c,b.tileMap),failed=planExpelWater(mine,'prey','prey',2,breathe)!,cleared=planExpelWater(failed.state,'prey','prey',19,breathe)!;
 assert.deepEqual([failed.cleared,failed.state.find(c=>c.id==='prey')!.actionsRemaining,cleared.cleared],[false,2,true]);
 const free=cleared.state.find(c=>c.id==='prey')!;
 assert.deepEqual([waterInLungs(free),free.aquaticBreath,free.actionsRemaining],[undefined,undefined,1]);
 assert.equal(planExpelWater(cleared.state,'prey','prey',19,breathe),undefined,'nothing left to expel');
 const ended=executeEndTurn(initialCombatantSnapshot(failed.state),endTurnRequest('gasp','prey'),{turnOwnerId:'prey',round:1,encounterId:b.encounter.id,encounterStartSeconds:0,initiativeOrder:['prey',b.me.id],sizeGeometry:{encounter:b.encounter,tileMap:b.tileMap}} as never,0,{next:()=>.5});
 assert.equal(ended.snapshot.state.find(c=>c.id==='prey')!.aquaticBreath?.remaining,5,JSON.stringify(ended).slice(0,400));
}
{ // Burning Hoofprints: it closes in leaving fire, and a saved fight keeps it burning.
 const b=board('pathfinder-monster-core:qvagIV8gqF0g3m3l'),prey=b.foe('prey',15,10),d=b.decide([prey]);
 assert.equal(d.type,'trail-stride');
 const request=nativeEnemyDecisionRequest('trail',b.me,d)!;
 assert.equal(request.actionId,TRAIL_STRIDE);
 const run=dispatchCombatAction(initialCombatantSnapshot([b.me,prey]),request,0,b.geometry(),{next:()=>.5}),after=run.snapshot.state.find(c=>c.id===b.me.id)!;
 assert.deepEqual([run.snapshot.receipts.at(-1)?.status,after.actionsRemaining,after.temporaryTerrain?.length],['completed',1,1]);
 assert.ok(after.temporaryTerrain![0].cells.some(c=>c.x===10&&c.y===10)&&!after.temporaryTerrain![0].cells.some(c=>c.x===after.x&&c.y===after.y));
 assert.equal(roundTrip(b,run.snapshot,1),'loaded');
 assert.notEqual(b.decide([prey],{...after,actionsRemaining:1}).type,'trail-stride','the last action is a Strike');
 assert.notEqual(b.decide([b.foe('beside',11,10)]).type,'trail-stride','not beside a foe');
}
{ // Larval Spit is its Strike for a foe it cannot reach.
 const b=board('pathfinder-monster-core:UuAvrw7KUEjOM6uN'),spit=b.me.weapons.find(w=>w.name==='Larval Spit')!;
 assert.deepEqual([spit.damageDice,spit.damageComponents],[0,[{formula:'2d8',type:'bleed',category:'persistent'}]]);
 const stuck={...b.me,speedFt:0,alternateSpeeds:undefined} as Combatant,d=b.decide([b.foe('prey',14,10)],stuck);
 assert.deepEqual([d.type,d.weapon?.name],['strike','Larval Spit']);
 // Closing in, it spits once at whoever has no larva yet, and then walks on.
 const near=b.foe('near',14,10),first=b.decide([near]);
 assert.deepEqual([first.type,first.weapon?.name],['strike','Larval Spit']);
 assert.equal(b.decide([{...near,conditions:[{name:'Attached Larva',sourceId:b.me.id,applicationId:'one',escapeBound:true,spellDC:21}]}]).type,'move');
 assert.equal(b.decide([b.foe('beside',11,10)]).weapon?.name,'Tentacle');
}
{ // Blade Brake answers a push that a hit brings, once the Strike is over.
 for(const root of ['pathfinder-monster-core:0rm0UDbXvwg4sSxQ','pathfinder-monster-core:V4rVnbjJbcOIdC4Z']){
  const b=board(root),brake={...classifyImportedFeat('Blade Brake','Class',2),slot:'Level 2 Class'},sword={id:'sword',name:'Sword',attackBonus:5,damageDice:1,damageDie:8,damageBonus:0,damageType:'slashing',propertyRunes:[],isRanged:false,reachFt:5,reload:0,traits:[],group:'sword'};
  const fighter=b.foe('fighter',16,10,{className:'Fighter',level:2,reactionAvailable:true,feats:[brake],weapons:[sword],heldWeaponHands:{sword:1}} as unknown as Partial<Combatant>);
  const chosen=chooseAuthoredCharge(b.me,[b.me,fighter],fighter,b.geometry())!,start=initialCombatantSnapshot([{...b.me,reactionAvailable:false},fighter]); // its own Reactive Strike would answer the manipulate
  const offered=dispatchCombatAction(start,authoredChargeRequest('ram',chosen),0,b.geometry(),{next:()=>.5}),prompt=pendingCombatPrompt(offered.snapshot)!;
  assert.deepEqual([prompt.reactorId,prompt.choices.map(c=>c.actionId)],['fighter',['reaction:blade-brake']]);
  const answer=(id:string|null)=>resumeCombatAction(JSON.parse(JSON.stringify(offered.snapshot)),combatPromptDecision(prompt,id),offered.snapshot.revision,b.geometry(),{next:()=>.5}).snapshot;
  const held=answer(prompt.choices[0].id),pushed=answer(null),who=(s:typeof held)=>s.state.find(c=>c.id==='fighter')!;
  assert.deepEqual([held.receipts.at(-1)?.status,who(held).x,who(held).reactionAvailable],['completed',16,false]);
  assert.deepEqual([pushed.receipts.at(-1)?.status,who(pushed).x,who(pushed).reactionAvailable],['completed',18,true]);
  assert.ok(who(held).currentHp<900&&who(held).currentHp===who(pushed).currentHp,'the hit lands either way');
  braked++;
 }
 assert.equal(braked,2);
}
console.log('Drown and Expel Water, Burning Hoofprints, Larval Spit, and Blade Brake against a push on a hit.');
{ // Counter Element: a kineticist of one element takes hold of a breath of that element before anyone saves.
 const b=board('pathfinder-monster-core:4n0nhynklrs2iHUJ'),key='monster-save:pathfinder-monster-core:4n0nhynklrs2iHUJ/scree-breath',friend=b.foe('friend',12,10);
 const kin=(over:Partial<Combatant>={})=>({...b.foe('kin',11,10,{level:8,className:'Kineticist',classDC:26,kineticAuraActive:true,freeHands:1,reactionAvailable:true,playerSubclass:'Single Gate (Earth)',feats:[{...classifyImportedFeat('Counter Element','Class',8),level:6}]}),...over}) as Combatant;
 const breathe=(k:Combatant,dice:number[],accept=true)=>{
  const start=initialCombatantSnapshot([b.me,k,friend]),request=[...publishedMonsterSaveCandidates(start,b.me.id,'breath',b.strike())].find(r=>r.actionId===key&&r.choices?.aimX===12)!;
  assert.ok(request,'a breath over both');
  let asked=0;const queue=[...dice],rng={next:()=>((queue.length>1?queue.shift()!:queue[0])-.5)/20};
  let r=routePublishedMonsterSave(start,request,b.strike(),rng);
  for(;r.kind==='native'&&r.result.status==='pending'&&asked<5;asked++){const ui=pendingCombatPrompt(r.result.snapshot)!;assert.match(ui.choices[0].label,/^Counter Element/);r=routePublishedMonsterSave(r.result.snapshot,request,b.strike(),rng,combatPromptDecision(ui,accept?ui.choices[0].id:null));}
  assert.ok(r.kind==='native'&&r.result.status==='completed',JSON.stringify(r.kind==='native'?{...r.result,snapshot:undefined}:r).slice(0,900));
  const by=(id:string)=>r.kind==='native'?r.result.snapshot.state.find(c=>c.id===id)!:undefined!;
  return {asked,hurt:[by('kin').currentHp<900,by('friend').currentHp<900],ready:by('kin').reactionAvailable};
 };
 // The dice: its recharge, a flat check nobody asks for here, then the counteract check at +16 against DC 17.
 assert.deepEqual(breathe(kin(),[1,10,5,1]),{asked:1,hurt:[false,true],ready:false},'a success spares only the kineticist');
 assert.deepEqual(breathe(kin(),[1,10,15,1]),{asked:1,hurt:[false,false],ready:false},'a critical success spares everyone');
 assert.deepEqual(breathe(kin({classDC:12}),[1,10,2,1]),{asked:1,hurt:[true,true],ready:false},'a critical failure counters nothing');
 assert.deepEqual(breathe(kin(),[1],false),{asked:1,hurt:[true,true],ready:true});
 for(const over of [{playerSubclass:'Single Gate (Fire)'},{playerSubclass:'Dual Gate (Earth, Fire)'},{kineticAuraActive:false},{reactionAvailable:false},{feats:[]}] as Partial<Combatant>[])assert.equal(breathe(kin(over),[1]).asked,0,JSON.stringify(over));
}
{ // Implement's Interruption also answers an action that only has the concentrate trait, and a critical hit disrupts it.
 const root='pathfinder-monster-core:Ro49rEZwBLkkoEKE',b=board(root),key='monster-save:'+root+'/sandstorm-wrath';
 const second=(id:string)=>({id,publishedFeatSourceId:id,name:id,category:'Feature' as const,level:5,summary:'',ruleStatus:'resolved' as const});
 const blade={id:'blade',name:'Shortsword',attackBonus:20,damageDice:1,damageDie:6,damageBonus:0,damageType:'piercing',traits:['agile','finesse'],isRanged:false,weaponCategory:'martial',group:'sword',propertyRunes:[],reachFt:5,reload:0};
 const thaum=(over:Partial<Combatant>={})=>({...b.foe('thaum',11,10,{level:7,className:'Thaumaturge',classDC:25,reactionAvailable:true,weapons:[blade] as never,thaumaturgeImplement:'weapon',thaumaturgeFirstImplement:'weapon',thaumaturgeImplementWeaponId:'blade',heldWeaponHands:{blade:1},exploitedVulnerability:{targetId:b.me.id,mode:'personal',type:'personal antithesis',amount:5}} as never),...over}) as Combatant;
 const use=(t:Combatant,face:number)=>{
  const start=initialCombatantSnapshot([b.me,t]),request=[...publishedMonsterSaveCandidates(start,b.me.id,'wrath',b.strike())].find(r=>r.actionId===key)!;assert.ok(request);
  const seen:string[]=[],rng={next:()=>face};let r=routePublishedMonsterSave(start,request,b.strike(),rng);
  for(let i=0;i<6&&r.kind==='native'&&r.result.status==='pending';i++){const ui=pendingCombatPrompt(r.result.snapshot)!,mine=ui.choices.find(c=>c.actionId==='reaction:implements-interruption');seen.push(...ui.choices.map(c=>c.actionId));r=routePublishedMonsterSave(r.result.snapshot,request,b.strike(),rng,combatPromptDecision(ui,mine?.id??null));}
  assert.ok(r.kind==='native',JSON.stringify(r).slice(0,400));
  const state=r.result.snapshot.state;return {seen,status:r.result.status,thaum:state.find(c=>c.id==='thaum')!,foe:state.find(c=>c.id===b.me.id)!};
 };
 const critical=use(thaum(),.99);
 assert.deepEqual([critical.seen,critical.status,critical.thaum.currentHp],[['reaction:implements-interruption'],'disrupted',900]);
 assert.ok(critical.foe.currentHp<b.me.currentHp&&!critical.thaum.reactionAvailable);
 assert.deepEqual(use(thaum({exploitedVulnerability:undefined}),.5).seen,[]);
 assert.deepEqual(use(thaum({x:14}),.5).seen,[]);
 // The same for an ordinary action with that trait: a will-o'-wisp going dark.
 {
  const w=board('pathfinder-monster-core:KgJq51AeYrENo3Db'),near=thaum({exploitedVulnerability:{targetId:w.me.id,mode:'personal',type:'personal antithesis',amount:5} as never});
  assert.ok(ownsWispGoDark(w.me));
  const dark=(t:Combatant,face:number)=>{
   const g=w.geometry(),rng={next:()=>face},sent=dispatchCombatAction(initialCombatantSnapshot([w.me,t]),wispGoDarkRequest('dark',w.me.id),0,g,rng);let run=sent.snapshot;const seen:string[]=[];
   for(let i=0;i<6&&run.pending;i++){const ui=pendingCombatPrompt(run)!,mine=ui.choices.find(c=>c.actionId==='reaction:implements-interruption');seen.push(...ui.choices.map(c=>c.actionId));run=resumeCombatAction(run,combatPromptDecision(ui,mine?.id??null),run.revision,g,rng).snapshot;}
   return {seen,status:run.receipts.at(-1)?.status,dark:run.state.find(c=>c.id===w.me.id)!.conditions.some(c=>c.name==='Wisp Go Dark'),ready:run.state.find(c=>c.id==='thaum')!.reactionAvailable};
  };
  assert.deepEqual(dark(near,.99),{seen:['reaction:implements-interruption'],status:'disrupted',dark:false,ready:false});
  assert.deepEqual(dark(near,.02),{seen:['reaction:implements-interruption'],status:'completed',dark:true,ready:false},'a miss lets it finish');
  assert.deepEqual(dark({...near,exploitedVulnerability:undefined},.5),{seen:[],status:'completed',dark:true,ready:true});
 }
 // With the bell in hand and the sword worn, a free Interact swaps them just before the Strike.
 const both=thaum({thaumaturgeImplement:'bell',thaumaturgeFirstImplement:'bell',secondImplement:{kind:'weapon'} as never,heldWeaponHands:{'thaumaturge:implement':1},feats:['class-features:Z8WpDAdAXyefLB7Q','class-features:YiDkrwaxiF7Gao7y','class-features:MZajaYrn6c1A1XcO'].map(second) as never});
 const drawn=use(both,.99);
 assert.deepEqual([drawn.seen,drawn.thaum.thaumaturgeImplement,drawn.thaum.heldWeaponHands],[['reaction:implements-interruption'],'weapon',{blade:1}]);
 assert.deepEqual(use({...both,feats:[]},.5).seen,[],'only an implement they own');
}
