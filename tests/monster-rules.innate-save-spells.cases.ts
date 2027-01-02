import {classifyImportedFeat} from '../src/lib/compendium/characterRules';
import {hero} from './support/castingBoard';
import {heldItemVulnerability,itemProvocationWillDefenseModifiers} from '../src/lib/rules/integration/heldItemVulnerability';
import {createStarterRoster} from '../src/lib/pathbuilderParser';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/rules/spellcasting/castOptions';
import {compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {settleSaveOutcome} from '../src/lib/rules/integration/saveOutcomeSettlement';
import assert from 'node:assert/strict';
import {combatPromptDecision,pendingCombatPrompt} from '../src/lib/rules/integration/combatPrompt';
import {RAW_WATCHFORT_BREACH_ENCOUNTER as enc} from '../src/data/campaigns/starstone/sessionFourEncounterPart02';
import {buildTileMap,initializeCombatants} from '../src/lib/combatEngine';
import {publishedInnateSpellFact,publishedEnemyInnateSaveSpell} from '../src/lib/monsterSpells';
import {enemySaveSpellId} from '../src/lib/rules/integration/publishedEnemySaveSpells';
import {bindPublishedMonsterSave,routePublishedMonsterSave,publishedMonsterSaveCandidates} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {reviewedSaveAbilityRequest} from '../src/lib/rules/integration/reviewedSaveAbility';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {abilityGreenlightIssues} from '../src/lib/rules/integration/abilityGreenlight';
import type {Combatant} from '../src/types/pf2e';

const root='pathfinder-monster-core-2:zfy0YOxEAMaeHAWI';
const fact=publishedInnateSpellFact(root,'Fear')!;
assert.equal(fact.rank,2);
assert.equal(fact.dailyUses,2);
assert.equal(fact.dc,20);
assert.equal(publishedInnateSpellFact('pathfinder-monster-core:kkAllKGsVCZVGFpf','Bane')?.dailyUses,1);
assert.equal(publishedEnemyInnateSaveSpell('pathfinder-monster-core:kkAllKGsVCZVGFpf','Bane',-1),undefined,'aura is not a direct save');
const actor={...initializeCombatants([],enc,[]).find(c=>c.sourceEnemyId==='s4-bastion-abrikandilu')!,x:1,y:1,conditions:[],actionsRemaining:3,attacksThisTurn:0};
const ab=actor.abilities!.find(a=>a.name==='Fear')!;
assert.equal(ab.spell?.rank,2);
assert.equal(ab.spell?.innateUsesPerDay,2);
assert.deepEqual(abilityGreenlightIssues(actor,ab,enc),[],'actual campaign ability completes every degree');
const target={id:'fear-target',name:'Target',side:'pc',x:2,y:1,zFt:0,level:4,actionsRemaining:3,currentHp:100,maxHp:100,tempHp:0,conditions:[],weapons:[],attacksThisTurn:0,sneakAttackDice:0,reactionAvailable:false,defeated:false,heroPoints:0,ac:15,speedFt:25,vision:'normal',initiative:1,saves:{fortitude:0,reflex:0,will:0}} as unknown as Combatant;
const g={encounter:enc,tileMap:buildTileMap([]),lightSources:[],darknessZones:[],round:1,turnOwnerId:actor.id,nowSeconds:0,defensiveWindows:true,outcomeWindows:true};
const id=enemySaveSpellId(actor.sourceEnemyId!,ab);
const d=bindPublishedMonsterSave(actor,id,g)!;
assert.deepEqual(d.frequency,{kind:'scope',scope:'day',limit:2});
assert.deepEqual(d.target,{kind:'single-hostile',rangeFt:30});
assert.equal(bindPublishedMonsterSave({...actor,abilities:actor.abilities!.map(a=>a.name==='Fear'?{...a,spell:{...a.spell!,innateUsesPerDay:3}}:a)},id,g),undefined);
let snap=initialCombatantSnapshot([actor,target]);
for(let n=0;n<2;n++){
 const req=reviewedSaveAbilityRequest('fear-'+n,actor.id,id,{kind:'direct',targetId:target.id});
 const r=routePublishedMonsterSave(snap,req,g,{next:()=>0.5});
 assert.ok(r.kind==='native'&&r.result.status==='completed',JSON.stringify(r.kind==='unsupported'?r.reason:r.result.status));
 assert.equal(r.result.snapshot.state.find(c=>c.id===actor.id)?.actionsRemaining,1);
 assert.equal(r.result.snapshot.state.find(c=>c.id===target.id)?.conditions.find(c=>c.name==='Frightened')?.value,2);
 snap={...r.result.snapshot,state:r.result.snapshot.state.map(c=>c.id===actor.id?{...c,actionsRemaining:3}:c)};
}
const request=reviewedSaveAbilityRequest('fear-over',actor.id,id,{kind:'direct',targetId:target.id});
assert.equal(routePublishedMonsterSave(snap,request,g,{next:()=>0.5}).kind,'unsupported');
assert.ok(![...publishedMonsterSaveCandidates(snap,actor.id,'spent',g)].some(r=>r.actionId===id));
assert.ok([...publishedMonsterSaveCandidates(snap,actor.id,'reset',{...g,nowSeconds:86400})].some(r=>r.actionId===id));
console.log('Ranked enemy innate spell ownership, save degrees and daily stock passed.');
// Root Magic on the actual published enemy spell transaction: the first
// eligible save spends the ward even without an optional response window.
{
 const warded={...target,daily:{rootMagicWards:[{ownerId:'ward-giver',bonus:2}]}};
 const before=initialCombatantSnapshot([actor,warded]);
 const req=reviewedSaveAbilityRequest('fear-root-magic',actor.id,id,{kind:'direct',targetId:target.id});
 const result=routePublishedMonsterSave(before,req,{...g,outcomeWindows:false},{next:()=>.9});
 assert.ok(result.kind==='native'&&result.result.status==='completed');
 const after=result.result.snapshot.state.find(c=>c.id===target.id)!;
 assert.equal(after.conditions.find(c=>c.name==='Frightened')?.value,1);
 assert.equal(after.daily?.rootMagicWards,undefined);
 assert.ok(result.result.snapshot.receipts.at(-1)?.changes.some(c=>c.data.rootMagicSpent===true));
}



// Both a successful save and a failed enemy spell attack can recharge a
// genuine Magus' depleted Spellstrike without spending the reaction.
import {classStanceState,spellDamageResistance} from '../src/lib/earlyClassFeatures';
import {SPELL_RETALIATION,CAPTURE_MAGIC} from '../src/lib/rules/integration/magusFollowups';
const retaliationFeat={...classifyImportedFeat('Spell Retaliation','Class',6),slot:'Class Feat 6'};
{
 const magus:Combatant={...target,className:'Magus',size:'Small',level:8,spellstrikeSpent:true,feats:[retaliationFeat],saves:{fortitude:15,reflex:15,will:15},reactionAvailable:false};
 const before=initialCombatantSnapshot([actor,magus]);
 const req=reviewedSaveAbilityRequest('fear-magus-recharge',actor.id,id,{kind:'direct',targetId:magus.id});
 const offered=routePublishedMonsterSave(before,req,g,{next:()=>.8});
 assert.ok(offered.kind==='native'&&offered.result.status==='pending',JSON.stringify(offered));
 const prompt=pendingCombatPrompt(offered.result.snapshot)!;
 assert.equal(prompt.choices[0].actionId,SPELL_RETALIATION);
 const finish=(accept:boolean)=>routePublishedMonsterSave(offered.result.snapshot,req,g,{next:()=>.8},combatPromptDecision(prompt,accept?prompt.choices[0].id:null));
 const used=finish(true),declined=finish(false);
 assert.ok(used.kind==='native'&&used.result.status==='completed',JSON.stringify(used));
 assert.ok(declined.kind==='native'&&declined.result.status==='completed');
 assert.equal(used.result.snapshot.state[1].spellstrikeSpent,false);
 assert.equal(used.result.snapshot.state[1].reactionAvailable,false);
 assert.equal(used.result.snapshot.state[1].actionsRemaining,magus.actionsRemaining);
 assert.equal(declined.result.snapshot.state[1].spellstrikeSpent,true);
 const unowned=routePublishedMonsterSave(initialCombatantSnapshot([actor,{...magus,feats:[]}]),req,g,{next:()=>.8});
 assert.ok(unowned.kind==='native'&&unowned.result.status==='completed');
 const failed=routePublishedMonsterSave(initialCombatantSnapshot([actor,{...magus,saves:{fortitude:0,reflex:0,will:0}}]),req,g,{next:()=>.1});
 assert.ok(failed.kind==='native'&&failed.result.status==='completed');
 assert.equal(failed.result.snapshot.state[1].spellstrikeSpent,true);
}
// Recognize Spell: a visible divine rank-two Fear uses Religion, not
// the first tradition listed on the spell. The bonus is scoped to this save.
{
 const trained={...target,reactionAvailable:true,skills:{religion:8},skillRanks:{religion:2},feats:[{id:'feats:MjQyTcV8Jiv1Jtln',name:'Recognize Spell',level:1,category:'Skill'}]} as unknown as Combatant;
 const geometry={...g,encounter:{...enc,ambientLight:'bright' as const}};
 const req=reviewedSaveAbilityRequest('fear-recognition',actor.id,id,{kind:'direct',targetId:target.id});
 const before=initialCombatantSnapshot([actor,trained]);
 const r=routePublishedMonsterSave(before,req,geometry,{next:()=>.95});
 assert.ok(r.kind==='native'&&r.result.status==='pending');
 const pending=r.result.snapshot.pending!;
 const choice=pending.choices.find(c=>c.actionId==='reaction:recognize-spell')!;
 assert.ok(choice);
 const dice=[.95,.9];
 const finish=routePublishedMonsterSave(r.result.snapshot,req,geometry,{next:()=>dice.shift()??.9},{id:'recognition-decision',transactionId:req.id,windowId:pending.windowId,choiceId:choice.id});
 assert.ok(finish.kind==='native'&&finish.result.status==='completed',JSON.stringify(finish.kind==='native'?{status:finish.result.status,issues:'issues' in finish.result?finish.result.issues:undefined}:finish));
 const after=finish.result.snapshot.state.find(a=>a.id===trained.id)!;
 assert.equal(after.reactionAvailable,false);
 assert.equal(after.conditions.find(c=>c.name==='Frightened')?.value,1);
 assert.ok(finish.result.snapshot.receipts.at(-1)?.changes.some(c=>c.data.recognizeSpellSpent===true));
 const quick={...trained,level:7,reactionAvailable:false,skillRanks:{religion:6 as const},feats:[...trained.feats!,{id:'feats:2rSyTfPgAmNAo01r',name:'Quick Recognition',level:7,category:'Skill' as const,summary:'Quick Recognition',ruleStatus:'resolved' as const}]};
 const qstart=initialCombatantSnapshot([actor,quick]);
 const qr=routePublishedMonsterSave(qstart,req,geometry,{next:()=>.95});
 assert.ok(qr.kind==='native'&&qr.result.status==='pending');
 const qp=qr.result.snapshot.pending!,qchoice=qp.choices.find(c=>c.actionId==='reaction:recognize-spell')!;
 assert.ok(qchoice);
 const qfinish=routePublishedMonsterSave(qr.result.snapshot,req,geometry,{next:()=>.95},{id:'quick-recognition-decision',transactionId:req.id,windowId:qp.windowId,choiceId:qchoice.id});
 assert.ok(qfinish.kind==='native'&&qfinish.result.status==='completed',JSON.stringify(qfinish));
 const qafter=qfinish.result.snapshot.state.find(a=>a.id===quick.id)!;
 assert.equal(qafter.reactionAvailable,false);
 assert.ok(qafter.abilityResources?.entries.some(e=>e.key==='feats:2rSyTfPgAmNAo01r'));
 assert.ok(qfinish.result.snapshot.receipts.at(-1)?.changes.some(c=>c.data.recognizeSpellQuick===true));
 const noFeat=initialCombatantSnapshot([actor,{...trained,feats:[]}]);
 const ordinary=routePublishedMonsterSave(noFeat,req,geometry,{next:()=>.9});
 assert.ok(ordinary.kind==='native'&&ordinary.result.status==='completed');
 assert.equal(ordinary.result.snapshot.state.find(a=>a.id===trained.id)?.conditions.find(c=>c.name==='Frightened')?.value,2);
}
// Probe every projected ranked occurrence against the actual ownership path.
import {instantiateCreature,lookupCreature} from '../src/lib/bestiary';
import casting from '../src/data/compendium/creature-spells.json';
import {publishedInnateSpellFacts} from '../src/lib/monsterSpells';
let reviewed=0;
for(const rootId of Object.keys(casting.records)){
 const creature=lookupCreature(rootId)!,rows=publishedInnateSpellFacts(rootId);
 for(const row of rows){
  if(!publishedEnemyInnateSaveSpell(rootId,row.name,creature.level))continue;
  const placed=instantiateCreature({compendiumId:rootId,id:'innate-probe',spawnX:1,spawnY:1});
  const arena={...enc,id:'innate-probe',gridWidth:12,gridHeight:12,terrainTiles:[],enemies:[placed],ambientLight:'bright' as const};
  const owner=initializeCombatants([],arena,[]).find(c=>c.side==='enemy')!;
  const ability=owner.abilities!.find(a=>a.name===row.name)!;
  assert.deepEqual(abilityGreenlightIssues(owner,ability,arena),[],creature.name+' '+row.name);
  reviewed++;
 }
}
assert.ok(reviewed>=18);
console.log('Ranked innate save spell cohort: '+reviewed+' source-owned occurrences pass four-degree probes.');


// Rank 3 Fear is a single daily cast against up to five separately saved targets.
{
 const placed=instantiateCreature({compendiumId:'pathfinder-monster-core-2:Ipbn4WsIT4DxAWEH',id:'five-fear',spawnX:1,spawnY:1});
 const arena={...enc,id:'five-fear',gridWidth:12,gridHeight:12,terrainTiles:[],enemies:[placed],ambientLight:'bright' as const};
 const owner=initializeCombatants([],arena,[]).find(c=>c.side==='enemy')!;
 const ability=owner.abilities!.find(a=>a.name==='Fear')!,key=enemySaveSpellId(placed.id,ability);
 const geometry={...g,encounter:arena,turnOwnerId:owner.id};
 const group=Array.from({length:6},(_,i)=>({...target,id:'target-'+i,x:2+i%3,y:1+Math.floor(i/3),saves:{...target.saves,will:-10}}));
 const initial=initialCombatantSnapshot([owner,...group]);
 const cast=[...publishedMonsterSaveCandidates(initial,owner.id,'five',geometry)].find(r=>r.actionId===key&&r.targetIds.length===5)!;
 assert.ok(cast,'AI can select the full legal target count');
 assert.equal(routePublishedMonsterSave(initial,{...cast,targetIds:group.map(t=>t.id)},geometry,{next:()=>0.5}).kind,'unsupported');
 const result=routePublishedMonsterSave(initial,cast,geometry,{next:()=>0.5});
 assert.ok(result.kind==='native'&&result.result.status==='completed');
 assert.equal(result.result.snapshot.state.filter(c=>c.conditions.some(x=>x.name==='Frightened')).length,5);
 assert.equal(result.result.snapshot.state[0].abilityResources?.entries[0].uses.length,1);
}

// A failed Will save against a mental effect can be rolled again through an
// ally's reaction: +1, the higher result, once for each reaction, and the
// creature that was helped is immune for a while.
{
 const feat=(sourceId:string,name:string)=>({id:sourceId,publishedFeatSourceId:sourceId,name,category:'Archetype' as const,level:4,summary:'',ruleStatus:'resolved' as const});
 const disgrace=feat('feats:ACVze8hUm9L5Slrg','Such a Disgrace!'),back=feat('feats:3aG0gkHulBIHqqGE','Turn Back the Clock');
 const placed=instantiateCreature({compendiumId:'pathfinder-monster-core-2:Ipbn4WsIT4DxAWEH',id:'reroll-fear',spawnX:1,spawnY:1});
 const arena={...enc,id:'reroll-fear',gridWidth:12,gridHeight:12,terrainTiles:[],enemies:[placed],ambientLight:'bright' as const};
 const owner=initializeCombatants([],arena,[]).find(c=>c.side==='enemy')!;
 const key=enemySaveSpellId(placed.id,owner.abilities!.find(a=>a.name==='Fear')!),dc=owner.abilities!.find(a=>a.name==='Fear')!.dc??bindPublishedMonsterSave(owner,key,{...g,encounter:arena,turnOwnerId:owner.id})!.dc;
 const geometry={...g,encounter:arena,turnOwnerId:owner.id};
 const scared={...target,id:'scared',x:2,y:1,saves:{...target.saves,will:dc-10}},friend={...target,id:'friend',x:5,y:5,reactionAvailable:true,feats:[disgrace]};
 // Dice: the first save, then the second one.
 const cast=(state:Combatant[],targets:string[],dice:number[],take:(actionId:string)=>boolean)=>{
  const start=initialCombatantSnapshot([owner,...state]),first=[...publishedMonsterSaveCandidates(start,owner.id,'again',geometry)].find(r=>r.actionId===key)!,request={...first,targetIds:targets};
  assert.ok(request,'cast at '+targets);
  const queue=[...dice],rng={next:()=>((queue.length>1?queue.shift()!:queue[0])-.5)/20};
  let r=routePublishedMonsterSave(start,request,geometry,rng);const seen:string[]=[];
  for(let n=0;n<8&&r.kind==='native'&&r.result.status==='pending';n++){
   const prompt=pendingCombatPrompt(r.result.snapshot)!,choice=prompt.choices.find(c=>take(c.actionId));
   seen.push(prompt.reactorId+' '+prompt.choices.map(c=>c.label).join('/'));
   r=routePublishedMonsterSave(r.result.snapshot,request,geometry,rng,combatPromptDecision(prompt,choice?.id??null));
  }
  assert.ok(r.kind==='native'&&r.result.status==='completed',JSON.stringify(r.kind==='native'?{...r.result,snapshot:undefined}:r).slice(0,900));
  const state2=r.result.snapshot.state,by=(id:string)=>state2.find(c=>c.id===id)!;
  return {seen,by,state:state2,fear:(id:string)=>by(id).conditions.find(c=>c.name==='Frightened')?.value??0};
 };
 const again=(id:string)=>id.startsWith('fortune:save-reroll:');
 const saved=cast([scared,friend],['scared'],[5,15],again);
 assert.deepEqual(saved.seen,['friend Such a Disgrace! (reaction) — reroll the save with +1, keep the higher result']);
 assert.deepEqual([saved.fear('scared'),saved.by('friend').reactionAvailable,saved.by('scared').reactionAvailable],[1,false,false]);
 assert.equal(cast([scared,friend],['scared'],[9,9],again).fear('scared'),1,'9 fails and 9 with the bonus succeeds');
 assert.equal(cast([scared,friend],['scared'],[5,1],again).fear('scared'),2,'the higher result stays');
 const declined=cast([scared,friend],['scared'],[5,15],()=>false);
 assert.deepEqual([declined.fear('scared'),declined.by('friend').reactionAvailable],[2,true]);
 assert.deepEqual(cast([scared,friend],['scared'],[15],again).seen,[],'only after a failure');
 // Immune for 10 minutes, too far, no reaction, no feat, or not an ally.
 const helped=[{...saved.by('scared'),conditions:[]},{...saved.by('friend'),reactionAvailable:true}] as Combatant[];
 for(const state of [helped,[scared,{...friend,x:9,y:9}],[scared,{...friend,reactionAvailable:false}],[scared,{...friend,feats:[]}],[{...scared,feats:[disgrace],reactionAvailable:true}]] as Combatant[][])
  assert.deepEqual(cast(state,['scared'],[5,15],again).seen,[]);
 // Amped Guidance keeps the die: +1, offered only when that turns the result, for a Focus Point.
 const seer=(over:Partial<Combatant>={}):Combatant=>({...hero('Psychic',4,{subclassName:'The Infinite Eye',selectedCantrips:[],selectedRank1Spells:[],selectedRank2Spells:[]}),id:'seer',x:9,y:9,...over}),guide=(id:string)=>id==='reaction:amped-guidance';
 const guided=cast([scared,seer()],['scared'],[9],guide);
 assert.deepEqual([guided.seen.length,guided.fear('scared'),guided.by('seer').reactionAvailable,guided.by('seer').focusPointsCurrent],[1,1,false,seer().focusPointsCurrent!-1]);
 assert.equal(cast([scared,seer()],['scared'],[9],()=>false).fear('scared'),2);
 assert.deepEqual(cast([scared,seer()],['scared'],[5],guide).seen,[],'+1 would not be enough');
 // Ring Bell against a spell: the caster saves first, and stupefied lowers the DC for everyone it targets.
 {
  const ringer=(over:Partial<Combatant>={}):Combatant=>({...target,id:'ringer',x:4,y:1,reactionAvailable:true,className:'Thaumaturge',level:5,classDC:60,thaumaturgeImplement:'bell',heldWeaponHands:{'thaumaturge:implement':1},exploitedVulnerability:{targetId:owner.id,mode:'personal',type:'personal antithesis',amount:4},...over}) as Combatant,rings=(id:string)=>id==='reaction:ring-bell';
  const other={...scared,id:'other',x:3},rung=cast([scared,other,ringer()],['scared','other'],[2,8],rings),quiet=cast([scared,other,ringer()],['scared','other'],[2,8],()=>false);
  assert.equal(rung.by(owner.id).conditions.find(c=>c.name==='Stupefied')?.value,2);
  assert.equal(rung.by('ringer').reactionAvailable,false);
  assert.deepEqual([rung.fear('scared'),rung.fear('other')],[1,1],'8 succeeds against a DC that is 2 lower');
  assert.deepEqual([quiet.fear('scared'),quiet.fear('other')],[2,2],'both fail without the bell');
  for(const over of [{exploitedVulnerability:undefined},{x:9,y:9},{reactionAvailable:false}] as Partial<Combatant>[])assert.deepEqual(cast([scared,ringer(over)],['scared'],[15],rings).seen,[]);
  // Divine Rebuttal: a Strike with the favored weapon, before the save, lifts every ally's save against it.
  const mace={id:'mace',name:'Scimitar',attackBonus:20,damageDice:1,damageDie:6,damageBonus:0,damageType:'slashing',traits:['forceful','sweep'],isRanged:false,weaponCategory:'martial',group:'sword',propertyRunes:[]};
  const cleric=(over:Partial<Combatant>={}):Combatant=>({...target,id:'rebutter',x:1,y:2,reactionAvailable:true,className:'Cleric',level:6,playerSpecials:['Deity: Sarenrae'],heldWeaponHands:{mace:1},weapons:[mace],feats:[{id:'feats:iLFK11lcw5hViTBS',publishedFeatSourceId:'feats:iLFK11lcw5hViTBS',name:'Divine Rebuttal',category:'Class',level:6,summary:'',ruleStatus:'resolved'}],...over}) as unknown as Combatant,rebuts=(id:string)=>id==='reaction:divine-rebuttal';
  const answered=cast([scared,other,cleric()],['scared','other'],[10,3,8],rebuts);
  assert.ok(answered.by(owner.id).currentHp<owner.currentHp,'the Strike lands');
  assert.equal(answered.by('rebutter').reactionAvailable,false);
  assert.deepEqual([answered.fear('scared'),answered.fear('other')],[1,1]);
  const missed=cast([scared,cleric()],['scared'],[1,8],rebuts);
  assert.deepEqual([missed.fear('scared'),missed.by('rebutter').reactionAvailable],[2,false]);
  for(const over of [{x:5},{playerSpecials:['Deity: Pharasma']},{heldWeaponHands:{}},{feats:[]},{level:5},{reactionAvailable:false}] as Partial<Combatant>[])assert.deepEqual(cast([scared,cleric(over)],['scared'],[15],rebuts).seen,[],JSON.stringify(over));
 }
 for(const over of [{focusPointsCurrent:0},{reactionAvailable:false},{playerSubclass:'The Silent Whisper'}])assert.deepEqual(cast([scared,seer(over)],['scared'],[9],guide).seen,[]);
 // One reaction helps one of two creatures that failed in the same cast.
 const second={...scared,id:'second',x:2,y:2},both=cast([scared,second,friend],['scared','second'],[5,15,5,15],again);
 assert.equal(both.seen.length,1);assert.deepEqual([both.fear('scared'),both.fear('second')].sort(),[1,2]);
 // All This Will Happen Again: your own reroll of a Will save against an emotion effect, once a day, whatever it shows.
 const kin=(ancestry:string,heritage:string,name:string):Combatant=>({...scared,id:'comb-pc-scared',sourceCharacterId:'scared',playerAncestry:ancestry,playerHeritage:heritage,reactionAvailable:true,feats:[{...classifyImportedFeat(name,'Ancestry',1),slot:'Level 1 Ancestry'}]});
 const samsaran=kin('Samsaran','Other','All This Will Happen Again'),repeated=cast([samsaran],['comb-pc-scared'],[5,9],again);
 assert.equal(repeated.fear('comb-pc-scared'),1,'9 with the status bonus succeeds');
 assert.deepEqual(repeated.by('comb-pc-scared').daily?.classFeatureDailyUses,['feats:Un8aEKnVULYAzP5L']);
 assert.equal(cast([samsaran],['comb-pc-scared'],[5,1],again).fear('comb-pc-scared'),3,'the second result counts');
 assert.deepEqual(cast([{...repeated.by('comb-pc-scared'),conditions:[],reactionAvailable:true}],['comb-pc-scared'],[5,15],again).seen,[],'once a day');
 // Unwavering Resilience: +1 before the roll against a mental effect; a critical success also bolsters.
 const ardande=kin('Human','Ardande','Unbowed, Unbroken'),steady=(id:string)=>id==='reaction:ancestry-save:Unwavering Resilience';
 const held=cast([ardande],['comb-pc-scared'],[9],steady);
 assert.deepEqual([held.fear('comb-pc-scared'),held.by('comb-pc-scared').reactionAvailable,held.by('comb-pc-scared').tempHp],[1,false,0]);
 const bolstered=cast([ardande],['comb-pc-scared'],[19],steady).by('comb-pc-scared');
 assert.deepEqual([bolstered.tempHp,bolstered.temporaryHpTurnDuration?.remaining],[ardande.level,10]);
 assert.equal(cast([ardande],['comb-pc-scared'],[9],()=>false).fear('comb-pc-scared'),2);
 // Know Oneself: a critical failure against an emotion effect is only a failure, once a day.
 const vudrani=kin('Human','Skilled Human','Know Oneself'),calm=cast([vudrani],['comb-pc-scared'],[1],again);
 assert.deepEqual([calm.fear('comb-pc-scared'),calm.by('comb-pc-scared').reactionAvailable],[2,false]);
 assert.equal(cast([vudrani],['comb-pc-scared'],[1],()=>false).fear('comb-pc-scared'),3);
 assert.deepEqual(cast([vudrani],['comb-pc-scared'],[5],again).seen,[],'not for a plain failure');
 assert.deepEqual(cast([{...calm.by('comb-pc-scared'),conditions:[],reactionAvailable:true}],['comb-pc-scared'],[1],again).seen,[],'once a day');
 // Your own: the new result counts even when it is worse, once a day.
 const clock={...scared,feats:[back],reactionAvailable:true};
 assert.equal(cast([clock],['scared'],[5,15],again).fear('scared'),1);
 const worse=cast([clock],['scared'],[5,1],again);
 assert.equal(worse.fear('scared'),3,'a critical failure replaces the failure');
 assert.deepEqual(cast([{...worse.by('scared'),conditions:[],reactionAvailable:true}] as Combatant[],['scared'],[5,15],again).seen,[]);
 // A Hero Point closes the other rerolls.
 const lucky=cast([{...scared,heroPoints:1},friend],['scared'],[5,6],id=>id==='fortune:hero-point');
 assert.deepEqual([lucky.seen.length,lucky.by('friend').reactionAvailable],[1,true]);
 console.log('Save rerolls through an ally or your own reaction passed.');
}

// Answers to a spell by what it does: mental damage, or a condition it would give.
{
 const kin=(heritage:string,ancestry:string,name:string,over:Partial<Combatant>={}):Combatant=>({...target,id:'comb-pc-kin',sourceCharacterId:'kin',x:2,y:1,currentHp:200,maxHp:200,heroPoints:0,playerAncestry:ancestry,playerHeritage:heritage,reactionAvailable:true,feats:[{...classifyImportedFeat(name,'Ancestry',1),slot:'Level 1 Ancestry'}],...over});
 const from=(compendiumId:string,spell:string)=>{
  const placed=instantiateCreature({compendiumId,id:'caster',spawnX:1,spawnY:1}),arena={...enc,id:'kin-'+spell,gridWidth:12,gridHeight:12,terrainTiles:[],enemies:[placed],ambientLight:'bright' as const};
  const owner={...initializeCombatants([],arena,[]).find(c=>c.side==='enemy')!,actionsRemaining:3},geometry={...g,encounter:arena,turnOwnerId:owner.id};
  return (who:Combatant,dice:number[],take:(id:string)=>boolean)=>{
   const start=initialCombatantSnapshot([owner,who]),request=[...publishedPreparedCandidates(start,owner.id,'kin',geometry,spell)][0];
   assert.ok(request,spell);
   const queue=[...dice],rng={next:()=>((queue.length>1?queue.shift()!:queue[0])-.5)/20},seen:string[]=[];
   let r=routeNativeDamageRequest(start,request,geometry,rng);
   for(let n=0;n<8&&r?.route.kind==='native'&&r.route.result.status==='pending';n++){
    const s=r.route.result.snapshot,prompt=pendingCombatPrompt(s)!,choice=prompt.choices.find(c=>take(c.actionId));
    seen.push(...prompt.choices.map(c=>c.actionId));
    r=routeNativeDamageRequest(s,request,geometry,rng,combatPromptDecision(prompt,choice?.id??null));
   }
   assert.ok(r?.route.kind==='native'&&r.route.result.status==='completed',JSON.stringify(r).slice(0,600));
   const at=(id:string)=>r!.route.kind==='native'?r!.route.result.snapshot.state.find(c=>c.id===id)!:undefined!;
   return {seen,kin:at('comb-pc-kin'),caster:at(owner.id)};
  };
 };
 // Empty Vessel (Clone-Risen): +2 to the Will save and mental resistance equal to level, for that effect alone.
 const daze=from('pathfinder-monster-core-2:0Hng8SRW8VZVmZ67','Daze'),vessel=(id:string)=>id==='reaction:ancestry-save:Empty Vessel',no=()=>false;
 const clone=kin('Reflection','Human','Clone-Risen',{level:2,saves:{fortitude:0,reflex:0,will:0}});
 const open=daze(clone,[2,20],vessel),shut=daze(clone,[2,20],no);
 assert.ok(shut.seen.some(vessel),shut.seen.join());
 assert.equal(shut.kin.currentHp<200,true);
 assert.equal(open.kin.currentHp-shut.kin.currentHp,Math.min(2,200-shut.kin.currentHp));
 assert.deepEqual([open.kin.reactionAvailable,open.kin.daily?.ancestryUses,open.kin.sourceScopedEffects?.length??0],[false,['Empty Vessel'],0],'nothing is left over');
 assert.ok(!daze({...open.kin,reactionAvailable:true},[2,20],no).seen.some(vessel),'once a day');
 // Sudden Mindfulness: a success against something that would dazzle becomes a critical success, and the caster is off-guard to you.
 const colors=from('pathfinder-monster-core-2:Hc3WmoUIoGTKttiP','Dizzying Colors'),again=(id:string)=>id.startsWith('fortune:save-reroll:');
 const monkey=kin('Ragdyan Vanara','Vanara','Sudden Mindfulness',{saves:{fortitude:0,reflex:0,will:0}}),dazed=(c:Combatant)=>c.conditions.map(k=>k.name);
 const roll=Array.from({length:20},(_,i)=>i+1).find(n=>colors(monkey,[n],no).seen.some(again))!;
console.log(Array.from({length:20},(_,i)=>i+1).map(n=>dazed(colors(monkey,[n],no).kin).join()+"/"+colors(monkey,[n],no).seen.length).join(" "));
 assert.ok(roll,'a success is offered');
 const alert=colors(monkey,[roll],again),dull=colors(monkey,[roll],no);
 assert.deepEqual([dazed(dull.kin),dazed(alert.kin),alert.kin.reactionAvailable],[['Dazzled'],[],false]);
 assert.deepEqual(alert.caster.conditions.filter(c=>c.name==='Off-Guard').map(c=>[c.vsId,c.expiresOnId,c.expiresAt]),[['comb-pc-kin','comb-pc-kin','end']]);
 assert.ok(!daze(kin('Ragdyan Vanara','Vanara','Sudden Mindfulness'),[15],no).seen.some(again),'Daze neither fascinates nor dazzles');
 console.log('Save answers by effect passed.');
}

// Burst targets are derived from the shared area geometry (including allies),
// and paying for a multi-recipient cast consumes only one daily use.
{
 const placed=instantiateCreature({compendiumId:'pathfinder-monster-core-2:FxGtlYqs1bRrpAuZ',id:'area-innate',spawnX:1,spawnY:1});
 const arena={...enc,id:'area-innate',gridWidth:16,gridHeight:16,terrainTiles:[],enemies:[placed],ambientLight:'bright' as const};
 const owner=initializeCombatants([],arena,[]).find(c=>c.side==='enemy')!;
 const ability=owner.abilities!.find(a=>a.name==='Fireball')!,key=enemySaveSpellId(placed.id,ability);
 const geometry={...g,encounter:arena,turnOwnerId:owner.id};
 const group=[{...target,id:'area-pc',x:8,y:6},{...target,id:'area-ally',side:'enemy' as const,x:8,y:7},{...target,id:'area-other',x:9,y:6}];
 const initial=initialCombatantSnapshot([owner,...group]);
 const cast=reviewedSaveAbilityRequest('area-cast',owner.id,key,{kind:'area',aim:{x:8,y:6}});
 assert.equal(routePublishedMonsterSave(initial,{...cast,targetIds:['area-pc']},geometry,{next:()=>0.5}).kind,'unsupported','cannot forge area recipients');
 const result=routePublishedMonsterSave(initial,cast,geometry,{next:()=>0.5});
 assert.ok(result.kind==='native'&&result.result.status==='completed');
 assert.equal(result.result.snapshot.state.filter(c=>c.side!=='enemy'&&c.currentHp<100).length,2);
 assert.ok(result.result.snapshot.state.find(c=>c.id==='area-ally')!.currentHp<100);
 assert.equal(result.result.snapshot.state[0].abilityResources?.entries[0].uses.length,1);
}
{
 const id='pathfinder-monster-core-2:Ipbn4WsIT4DxAWEH';
 assert.equal(publishedEnemyInnateSaveSpell(id,'Fear (At Will)',lookupCreature(id)!.level)?.spell?.innateUsesPerDay,undefined);
 assert.equal(publishedEnemyInnateSaveSpell(id,'Fear (At Will)',lookupCreature(id)!.level)?.spell?.name,'Fear');
}

import {RAW_FOUNDRY_RAID_ENCOUNTER} from '../src/data/campaigns/starstone/sessionThreeEncounterPart01';
import {chooseInnateSelfSize,innateSelfSizeRequest} from '../src/lib/rules/integration/reviewedInnateSizeSpell';
import {dispatchCombatAction,resumeCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {meleeReachFt,sizeMeleeDamageBonus,restoreExpiredSize} from '../src/lib/rules/combat/sizeEffects';
import {decideEnemyAction} from '../src/lib/combatEngine';
import {nativeEnemyDecisionRequest} from '../src/lib/rules/integration/enemyDecisionRequest';
{
 const encounter={...RAW_FOUNDRY_RAID_ENCOUNTER,terrainTiles:[],ambientLight:'bright' as const};
 const owner={...initializeCombatants([],encounter,[]).find(c=>c.sourceEnemyId==='s3-foundry-earth-scamp')!,x:1,y:1,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[]};
 const victim={...target,x:4,y:1,reactionAvailable:false};
 const tileMap=buildTileMap([]);
 const strike={...g,encounter,tileMap,turnOwnerId:owner.id,nowSeconds:6};
 const geom={encounter,tileMap,strike};
 const start=initialCombatantSnapshot([owner,victim]);
 assert.ok(chooseInnateSelfSize(owner,start.state,strike));
 const decision=decideEnemyAction(owner,start.state,encounter,tileMap,1,[],[],geom);
 assert.equal(decision.type,'innate-self-size');
 const request=innateSelfSizeRequest('enlarge',owner.id);
 assert.equal(nativeEnemyDecisionRequest('enlarge',owner,decision)?.actionId,request.actionId);
 const result=dispatchCombatAction(start,request,0,geom,{next:()=>{throw Error('No roll required');}});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 const after=result.snapshot.state[0];
 assert.equal(after.size,'Large');assert.equal(after.actionsRemaining,1);assert.equal(after.attacksThisTurn,0);
 assert.equal(sizeMeleeDamageBonus(after),2);assert.equal(meleeReachFt(after,owner.weapons[0]),meleeReachFt(owner,owner.weapons[0])+5);
 const effect=after.conditions.find(c=>c.name==='Enlarged')!;
 assert.equal(effect.durationRounds,50);assert.equal(effect.counteractTarget?.dc,17);
 assert.equal(after.abilityResources?.entries[0].uses.length,1);
 const expired=restoreExpiredSize(after,{...after,conditions:[]},result.snapshot.state,geom);
 assert.equal(expired.size,owner.size);
 const ready={...expired,actionsRemaining:3};
 assert.equal(chooseInnateSelfSize(ready,[ready,victim],strike),false,'daily stock consumed');
 assert.equal(chooseInnateSelfSize(ready,[ready,victim],{...strike,nowSeconds:86406}),true,'daily stock restored');
 console.log('Earth Scamp: native self-Enlarge, AI, footprint, melee reach and damage, duration and daily ledger passed.');
 // A failed daily cast spends both actions and its exact innate use; the
 // same ordinary start also opens the Reactive Strike window on this owner.
 const geometry={...geom,strike:{...strike,defensiveWindows:true,outcomeWindows:true}};
 for(const success of [false,true]){
  const a:Combatant={...owner,conditions:[{name:'Stupefied',value:1}]};
  const r=innateSelfSizeRequest('enlarge-flat-'+success,a.id);
  const settled=dispatchCombatAction(initialCombatantSnapshot([a,victim]),r,0,geometry,{next:()=>success?0.99:0});
  assert.ok(settled.route.route==='resolver'&&settled.route.result.status===(success?'completed':'disrupted'),JSON.stringify(settled.route).slice(0,400));
  const after=settled.snapshot.state[0];
  assert.equal(after.actionsRemaining,1);
  assert.equal(after.size,success?'Large':owner.size);
  assert.equal(after.abilityResources?.entries[0].uses.length,1);
  assert.equal(chooseInnateSelfSize({...after,actionsRemaining:3},[{...after,actionsRemaining:3},victim],geometry.strike),false);
 }
 const weapon={id:'size-reactive-sword',name:'Sword',group:'sword',attackBonus:40,damageDice:1,damageDie:4,damageBonus:0,damageType:'slashing',isRanged:false,reachFt:5,reload:0,traits:[],propertyRunes:[]} as Combatant['weapons'][number];
 const reactor:Combatant={...victim,x:2,y:1,weapons:[weapon],hasReactiveStrike:true,reactionAvailable:true,heldWeaponHands:undefined,sourceCharacterId:undefined};
 const r=innateSelfSizeRequest('enlarge-reactive',owner.id);
 let pending=dispatchCombatAction(initialCombatantSnapshot([owner,reactor]),r,0,geometry,{next:()=>0.99});
 let offered=false;
 for(let n=0;pending.snapshot.pending&&n<8;n++){
  const p=pending.snapshot.pending,choice=p.choices.find(c=>c.reactorId===reactor.id&&c.actionId==='reaction:reactive-strike');
  if(choice)offered=true;
  pending=resumeCombatAction(JSON.parse(JSON.stringify(pending.snapshot)),{id:r.id+':decision:'+n,transactionId:r.id,windowId:p.windowId,choiceId:choice?.id??null},pending.snapshot.revision,geometry,{next:()=>0.99});
 }
 assert.ok(offered,'daily innate spell offers Reactive Strike');
 assert.ok(pending.route.route==='resolver'&&pending.route.result.status==='disrupted',JSON.stringify(pending.route).slice(0,400));
 assert.equal(pending.snapshot.state[0].actionsRemaining,1);
 assert.equal(pending.snapshot.state[0].size,owner.size);
 assert.equal(pending.snapshot.state[0].abilityResources?.entries[0].uses.length,1);
 assert.equal(pending.snapshot.state[1].reactionAvailable,false);
 console.log('Earth Scamp: interrupted daily cast pays actions and exact stock once.');

}

import {STAKE_CLIMAX_ENCOUNTER} from '../src/data/campaigns/starstone/sessionFourEncounterPart03';
import {chooseAuthoredCharge,authoredChargeRequest} from '../src/lib/rules/integration/suddenCharge';
{
 const encounter={...STAKE_CLIMAX_ENCOUNTER,terrainTiles:[],ambientLight:'bright' as const};
 const owner={...initializeCombatants([],encounter,[]).find(c=>c.sourceEnemyId==='s4-alpha-siege-hound')!,x:1,y:1,zFt:0,actionsRemaining:3,attacksThisTurn:0,conditions:[]};
 const victim={...target,x:6,y:1,ac:22,reactionAvailable:false};
 const tileMap=buildTileMap([]);
 const strike={...g,encounter,tileMap,turnOwnerId:owner.id,nowSeconds:6};
 const geom={encounter,tileMap,strike};
 const start=initialCombatantSnapshot([owner,victim]);
 const choice=chooseAuthoredCharge(owner,start.state,victim,geom);
 assert.ok(choice,'actual siege-hound acquires charge');
 const approach={...victim,x:8};
 const decision=decideEnemyAction(owner,[owner,approach],encounter,tileMap,1,[],[],geom);
 assert.equal(decision.type,'authored-charge');
 assert.equal(nativeEnemyDecisionRequest('charge-ai',owner,decision)?.actionId,authoredChargeRequest('charge-ai',choice).actionId);
 assert.deepEqual(abilityGreenlightIssues(owner,owner.abilities!.find(a=>a.name==='Overclocked Mauling Charge')!,encounter),[]);
 const request=authoredChargeRequest('mauling-charge',choice);
 const result=dispatchCombatAction(start,request,0,geom,{next:()=>0.5});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 const after=result.snapshot.state[0],hit=result.snapshot.state[1];
 assert.equal(after.actionsRemaining,1);assert.equal(after.attacksThisTurn,1);
 assert.notEqual(after.x,owner.x);
 assert.equal(hit.currentHp,82);
 assert.equal(hit.conditions.some(c=>c.name==='Off-Guard'&&c.sourceId===owner.id),true);
 const missed=dispatchCombatAction(initialCombatantSnapshot([owner,{...victim,ac:100}]),request,0,geom,{next:()=>0.5});
 assert.equal(missed.snapshot.state[1].currentHp,100);
 assert.equal(missed.snapshot.state[1].conditions.some(c=>c.name==='Off-Guard'),false);
 assert.equal(dispatchCombatAction(initialCombatantSnapshot([{...owner,abilities:[]},victim]),request,0,geom,{next:()=>0.5}).snapshot.revision,0);
 console.log('Siege-hound: native movement + Strike charge, exact damage, hit-only Off-Guard, ownership and MAP passed.');
}
import {WOLF_GULLY_ENCOUNTER} from '../src/data/campaigns/starstone/sessionFourEncounterPart03';
{
 const warg=initializeCombatants([],WOLF_GULLY_ENCOUNTER,[]).find(c=>c.sourceEnemyId==='s4-gully-wolf')!;
 const result=abilityGreenlightIssues(warg,warg.abilities!.find(a=>a.name==='Avenging Bite')!,WOLF_GULLY_ENCOUNTER);
 assert.match(result?.[0]??'',/^Ordinary root Strike reaction verified/);
 console.log('Actual Cairnlands Warg: Avenging Bite reacts to a missed attack on its ally, preserves MAP and spends one reaction.');
}


// Blood Rising (PC2 sorcerer reaction): an enemy targets the sorcerer with a
// spell of the bloodline's tradition (the abrikandilu's divine innate Fear).
// The generated blood magic +1 to saves applies to that save and lasts until
// the start of the sorcerer's next turn.
{
 const {createRecommendedDraft,buildCharacterSheetFromDraft}=await import('../src/lib/pf2eBuilderData');
 const {pendingCombatPrompt,combatPromptDecision}=await import('../src/lib/rules/integration/combatPrompt');
 const {liveCompiledModifiers}=await import('../src/lib/rules/integration/liveCompiledEffects');
 const {publishedEnemySpellTradition}=await import('../src/lib/monsterSpells');
 assert.equal(publishedEnemySpellTradition(root,'Fear',false,[]),'divine','the casting entry tradition is recorded');
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Sorcerer',1),subclassName:'Angelic (Divine)',selectedFeats:[]});
 const base=initializeCombatants([sheet],enc,[]).find(c=>c.side==='pc')!;
 const feat={id:'blood-rising',name:'Blood Rising',level:1,category:'Class'} as unknown as NonNullable<Combatant['feats']>[number];
 const sorcerer:Combatant={...base,saves:{...base.saves,will:8},id:'rising-sorcerer',x:2,y:1,zFt:0,heroPoints:0,reactionAvailable:true,conditions:[],feats:[...(base.feats??[]),feat]};
 const run=(accept:boolean,who:Combatant=sorcerer)=>{
  const initial=initialCombatantSnapshot([actor,who]);
  const req=reviewedSaveAbilityRequest('rising-'+accept,actor.id,id,{kind:'direct',targetId:who.id});
  const offered=routePublishedMonsterSave(initial,req,g,{next:()=>0.5});
  assert.ok(offered.kind==='native',JSON.stringify(offered));
  if(offered.result.status!=='pending')return {offered:false as const,state:offered.result.snapshot.state};
  const prompt=pendingCombatPrompt(offered.result.snapshot)!;
  const rising=prompt.choices.find(c=>c.actionId==='reaction:blood-rising:angelic-self');
  assert.ok(rising,JSON.stringify(prompt.choices.map(c=>c.actionId)));
  const done=routePublishedMonsterSave(offered.result.snapshot,req,g,{next:()=>0.5},combatPromptDecision(prompt,accept?rising.id:null));
  assert.ok(done.kind==='native'&&done.result.status==='completed',JSON.stringify(done.kind==='native'?(done.result as {issues?:unknown}).issues??done.result.status:done).slice(0,800));
  const check=done.result.snapshot.receipts.at(-1)!.events.find(e=>e.type==='check.degree'&&e.data.subjectId===who.id)!.data;
  return {offered:true as const,state:done.result.snapshot.state,degree:check.degree as string};
 };
 const yes=run(true),no=run(false);
 assert.ok(yes.offered&&no.offered);
 assert.deepEqual([yes.degree,no.degree],['success','failure'],'+1 status bonus to the triggering Will save (11 + 8 vs DC 20)');
 const after=yes.state.find(c=>c.id===sorcerer.id)!;
 assert.equal(after.reactionAvailable,false);
 assert.equal(liveCompiledModifiers(after,'reflex')[0]?.value,1,'the blood magic effect lasts');
 assert.equal(run(true,{...sorcerer,feats:base.feats}).offered,false,'requires the feat');
 const occult=initializeCombatants([buildCharacterSheetFromDraft({...createRecommendedDraft('Sorcerer',1),subclassName:'Aberrant (Occult)',selectedFeats:[]})],enc,[]).find(c=>c.side==='pc')!;
 assert.equal(run(true,{...occult,id:'rising-occult',x:2,y:1,zFt:0,heroPoints:0,reactionAvailable:true,conditions:[],feats:[...(occult.feats??[]),feat]}).offered,false,'only spells of the bloodline tradition');
 console.log('Blood Rising: tradition-matched targeting spell, save bonus and lasting blood magic.');
}

// Counterspell (Prepared): the abrikandilu casts Fear, which the wizard has
// prepared; the wizard expends that slot and counteracts the casting.
{
 const {createRecommendedDraft,buildCharacterSheetFromDraft}=await import('../src/lib/pf2eBuilderData');
 const {pendingCombatPrompt,combatPromptDecision}=await import('../src/lib/rules/integration/combatPrompt');
 const {resolveSpellEntry}=await import('../src/lib/pf2eCompendium');
 const {COUNTERSPELL_REACTION,COUNTER_THOUGHT_REACTION}=await import('../src/lib/rules/integration/counterspell');
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Wizard',3),selectedFeats:[]});
 const base=initializeCombatants([sheet],enc,[]).find(c=>c.side==='pc')!;
 const fear=resolveSpellEntry('Fear',1,'arcane',3,false);
 const sc=base.spellcasters![0];
 const caster={...sc,spells:[...sc.spells.filter(s=>s.name!=='Fear'),fear],preparedSlots:{...sc.preparedSlots,2:[{spellName:'Fear',expended:false},...(sc.preparedSlots?.[2]??[]).slice(1)]}};
 const feat={id:'counterspell',name:'Counterspell (Prepared)',level:1,category:'Class'} as unknown as NonNullable<Combatant['feats']>[number];
 const wizard:Combatant={...base,id:'counter-wizard',x:2,y:2,zFt:0,heroPoints:0,reactionAvailable:true,conditions:[],spellcasters:[caster,...base.spellcasters!.slice(1)],feats:[...(base.feats??[]),feat]};
 const run=(accept:boolean,die:number,who:Combatant=wizard)=>{
  const req=reviewedSaveAbilityRequest('counter-'+accept+die,actor.id,id,{kind:'direct',targetId:target.id});
  const offered=routePublishedMonsterSave(initialCombatantSnapshot([actor,target,who]),req,g,{next:()=>die});
  assert.ok(offered.kind==='native',JSON.stringify(offered));
  if(offered.result.status!=='pending')return {offered:false as const};
  const prompt=pendingCombatPrompt(offered.result.snapshot)!;
  const choice=prompt.choices.find(c=>c.actionId===COUNTERSPELL_REACTION||c.actionId===COUNTER_THOUGHT_REACTION);
  assert.ok(choice,JSON.stringify(prompt.choices.map(c=>c.actionId)));
  const done=routePublishedMonsterSave(offered.result.snapshot,req,g,{next:()=>die},combatPromptDecision(prompt,accept?choice.id:null));
  assert.ok(done.kind==='native'&&done.result.status===(accept&&die>.9?'disrupted':'completed'),JSON.stringify(done.kind==='native'?[done.result.status,(done.result as {issues?:unknown}).issues]:done));
  const s=done.result.snapshot.state;
  return {offered:true as const,wizard:s.find(c=>c.id===wizard.id)!,target:s.find(c=>c.id===target.id)!,caster:s.find(c=>c.id===actor.id)!};
 };
 const countered=run(true,0.99);
 assert.ok(countered.offered);
 assert.equal(countered.target.conditions.some(c=>c.name==='Frightened'),false,'the countered Fear has no effect');
 assert.equal(countered.caster.actionsRemaining,1,'the caster still spent the actions');
 assert.equal(countered.wizard.reactionAvailable,false);
 assert.equal(countered.wizard.spellcasters![0].preparedSlots![2][0].expended,true,'the prepared Fear is expended');
 const failed=run(true,0.3);
 assert.ok(failed.offered&&failed.wizard.spellcasters![0].preparedSlots![2][0].expended&&failed.target.conditions.some(c=>c.name==='Frightened'),'a failed counteract still expends the slot; Fear resolves');
 const declined=run(false,0.99);
 assert.ok(declined.offered&&declined.wizard.reactionAvailable&&!declined.wizard.spellcasters![0].preparedSlots![2][0].expended);
 assert.equal(run(true,0.99,{...wizard,feats:base.feats}).offered,false,'requires the feat');
 const unprepared={...caster,preparedSlots:Object.fromEntries(Object.entries(caster.preparedSlots).map(([k,v])=>[k,(v??[]).map(x=>x.spellName==='Fear'?{...x,spellName:null}:x)]))};
 assert.equal(run(true,0.99,{...wizard,spellcasters:[unprepared]}).offered,false,'requires the same spell prepared');
 // Counterspell (Spontaneous): a sorcerer spends the lowest slot that matches the spell's rank.
 const born=initializeCombatants([buildCharacterSheetFromDraft({...createRecommendedDraft('Sorcerer',3),selectedFeats:[]})],enc,[]).find(c=>c.side==='pc')!,pool=born.spellcasters![0];
 const known=resolveSpellEntry('Fear',1,pool.tradition as 'arcane',3,false);
 const sorcerer:Combatant={...born,id:wizard.id,x:2,y:2,zFt:0,heroPoints:0,reactionAvailable:true,conditions:[],feats:[...(born.feats??[]),{...feat,name:'Counterspell (Spontaneous)'}],
  spellcasters:[{...pool,signatureSpells:['Fear'],spells:[...pool.spells.filter(s=>s.name!=='Fear'),known]},...born.spellcasters!.slice(1)]};
 const spent=run(true,0.99,sorcerer);
 assert.ok(spent.offered&&!spent.target.conditions.some(c=>c.name==='Frightened')&&!spent.wizard.reactionAvailable,'the sorcerer counters it');
 const used=(c:Combatant)=>Object.values(c.spellcasters![0].slotsUsed).reduce((n,v)=>n+v,0);
 assert.equal(used(spent.wizard)-used(sorcerer),1,'for one slot');
 assert.equal(run(true,0.99,{...sorcerer,spellcasters:[{...pool,spells:pool.spells.filter(s=>s.name!=='Fear')}]}).offered,false,'only a spell in the repertoire');
 // Counter Thought: a psychic needs no Fear, only a slot for some mental spell.
 const mindful=initializeCombatants([buildCharacterSheetFromDraft({...createRecommendedDraft('Psychic',3),selectedFeats:[]})],enc,[]).find(c=>c.side==='pc')!,slots=mindful.spellcasters![0];
 const daze={...resolveSpellEntry('Command',1,'occult',3,false),name:'Command'},plain=slots.spells.filter(s=>s.rank===0);
 const psychic:Combatant={...mindful,id:wizard.id,x:2,y:2,zFt:0,heroPoints:0,reactionAvailable:true,conditions:[],feats:[...(mindful.feats??[]),{...feat,name:'Counter Thought'}],spellcasters:[{...slots,spells:[...plain,daze]},...mindful.spellcasters!.slice(1)]};
 const thought=run(true,0.99,psychic);
 assert.ok(thought.offered&&!thought.target.conditions.some(c=>c.name==='Frightened')&&!thought.wizard.reactionAvailable,'Fear is mental');
 assert.equal(used(thought.wizard)-used(psychic),1);
 assert.equal(run(true,0.99,{...psychic,spellcasters:[{...slots,spells:plain}]}).offered,false,'a slot that can cast no mental spell');
 assert.equal(run(true,0.99,{...psychic,feats:mindful.feats}).offered,false);
 console.log('Counterspell (Prepared): expends the matching preparation and counteracts an enemy save spell.');
}
import { RAW_CARAVAN_AMBUSH_ENCOUNTER } from '../src/data/campaigns/starstone/sessionFourEncounterPart01';
import { shieldRequest,strikeRequest } from '../src/lib/rules/integration/basicCombatActions';
import { canEnemyRaiseShield } from '../src/lib/rules/combat/enemyTurnPlanner';
import { applyStrikeChange } from '../src/lib/rules/integration/strikeChanges';
import type { WeaponAttack } from '../src/types/pf2e';
{
 const encounter={...RAW_CARAVAN_AMBUSH_ENCOUNTER,terrainTiles:[],ambientLight:'bright' as const};
 const captain={...initializeCombatants([],encounter,[]).find(c=>c.sourceEnemyId==='s4-caravan-graveknight-boss')!,x:2,y:2,zFt:0,actionsRemaining:3,conditions:[],reactionAvailable:true};
 assert.equal(captain.shield?.hardness,8);
 assert.equal(captain.shield?.currentHp,64);
 assert.ok(canEnemyRaiseShield(captain));
 const weapon={id:'test-sword',name:'Sword',attackBonus:21,damageDice:1,damageDie:8,damageBonus:12,damageType:'slashing',reachFt:5,isRanged:false,reload:0,traits:[],group:'sword',propertyRunes:[]} as WeaponAttack;
 const attacker={...target,id:'shield-probe-attacker',x:1,y:2,zFt:0,weapons:[weapon],actionsRemaining:3,attacksThisTurn:0};
 const tileMap=buildTileMap([]);
 const strike={...g,encounter,tileMap,turnOwnerId:captain.id,defensiveWindows:false,outcomeWindows:false};
 const geom={encounter,tileMap,strike};
 const initial=initialCombatantSnapshot([captain,attacker]);
 const raise=dispatchCombatAction(initial,shieldRequest('knight-raise',captain.id),0,geom,{next:()=>0.5});
 assert.ok(raise.route.route==='resolver'&&raise.route.result.status==='completed',JSON.stringify(raise.route));
 assert.equal(raise.snapshot.state[0].actionsRemaining,2);
 assert.ok(raise.snapshot.state[0].conditions.some(c=>c.name==='Shield Raised'));
 const hitG={...geom,strike:{...strike,turnOwnerId:attacker.id}};
 const hit=dispatchCombatAction(raise.snapshot,strikeRequest('knight-hit',attacker.id,captain.id,weapon.id),raise.snapshot.revision,hitG,{next:()=>0.5});
 assert.ok(hit.route.route==='resolver'&&hit.route.result.status==='completed',JSON.stringify(hit.route));
 const change=hit.snapshot.receipts.at(-1)!.changes.find(c=>c.type==='strike.damage')!;
 assert.equal(change.data.automaticShieldBlock,true);
 const blocked=hit.snapshot.state[0];
 assert.equal(blocked.currentHp,captain.currentHp-9); // 1d8=5 +12, minus Hardness 8.
 assert.equal(blocked.shield?.currentHp,55);
 assert.equal(blocked.reactionAvailable,true);
 assert.equal(blocked.abilityResources?.entries[0].uses.length,1);
 // The preview and native replay must agree; the same round cannot use a second block.
 const replay=applyStrikeChange(raise.snapshot.state,change,undefined,encounter.id,hitG.strike)[0];
 assert.equal(replay.currentHp,blocked.currentHp);
 assert.deepEqual(replay.shield,blocked.shield);
 assert.deepEqual(replay.abilityResources,blocked.abilityResources);
 const next=dispatchCombatAction(hit.snapshot,strikeRequest('knight-hit-again',attacker.id,captain.id,weapon.id),hit.snapshot.revision,hitG,{next:()=>0.5});
 assert.ok(next.route.route==='resolver'&&next.route.result.status==='completed');
 assert.equal(next.snapshot.state[0].shield?.currentHp,55);
 assert.equal(next.snapshot.state[0].currentHp,blocked.currentHp-17);
 // Use an actual paid compiled spell attack; compare to the exact same hit
 // with no raised shield, then verify spell and weapon share the round ledger.
 const [wizard]=initializeCombatants(createStarterRoster(2).filter(p=>p.id==='iconic-ezren'),encounter,[]).filter(c=>c.side==='pc');
 const projectile=resolveSpellEntry('Telekinetic Projectile',0,'arcane',2);
 const caster:Combatant={...wizard,level:2,x:6,y:2,zFt:0,actionsRemaining:3,attacksThisTurn:0,heroPoints:0,spellcasters:wizard.spellcasters!.map(sc=>({...sc,spells:[projectile]}))};
 const option=buildCastOptions(caster).find(o=>o.usable&&o.spell.name===projectile.name)!;
 assert.ok(option);
 const selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2 as const,programChoice:'slashing'};
 const spellG={...hitG.strike,turnOwnerId:caster.id};
 const raised={...raise.snapshot.state[0],ac:10};
 const cast=(name:string,foe:Combatant)=>{
  const snapshot=initialCombatantSnapshot([foe,caster]);
  const request=compiledEffectSpellRequest(name,selection,foe.id);
  const result=executeCompiledEffectSpell(snapshot,request,0,spellG,{next:()=>.999});
  assert.equal(result.status,'completed',JSON.stringify(result.status==='rejected'?result.issues:result.status));
  assert.equal(result.snapshot.state[1].actionsRemaining,1);
  return result.snapshot.state[0];
 };
 const baseline=cast('shield-spell-unraised',{...raised,conditions:[]});
 const spellBlocked=cast('shield-spell-raised',raised);
 const spellDamage=raised.currentHp-baseline.currentHp;
 assert.ok(spellDamage>8);
 assert.equal(spellBlocked.currentHp,baseline.currentHp+8);
 assert.equal(spellBlocked.shield?.currentHp,64-(spellDamage-8));
 assert.equal(spellBlocked.reactionAvailable,true);
 assert.equal(spellBlocked.abilityResources?.entries[0].uses.length,1);
 const weaponFirst=cast('shield-spell-after-strike',{...blocked,ac:10});
 assert.equal(weaponFirst.currentHp,blocked.currentHp-spellDamage);
 assert.equal(weaponFirst.shield?.currentHp,blocked.shield?.currentHp);
 const save=settleSaveOutcome([raised,caster],{packets:[{type:'bludgeoning',amount:20}],conditions:[],persistent:[]},{originId:caster.id,targetId:raised.id,turnOwnerId:caster.id,fallbackDamageType:'bludgeoning',criticalDamage:false,magical:true,spell:true},()=>1);
 assert.equal(save.state[0].shield?.currentHp,64);
 assert.equal(save.state[0].currentHp,raised.currentHp-20);
 console.log('Actual Graveknight Captain: paid Raise Shield, automatic physical Strike and spell-attacks share the round ledger; save damage excluded, reaction preserved.');
}

import {publishedMonsterCriticalDC} from '../src/lib/rules/integration/publishedWeaponSpecialization';
import {criticalSpecializationActive} from '../src/lib/rules/integration/criticalSpecialization';
{
 const encounter={...RAW_CARAVAN_AMBUSH_ENCOUNTER,terrainTiles:[],ambientLight:'bright' as const};
 const captain={...initializeCombatants([],encounter,[]).find(c=>c.sourceEnemyId==='s4-caravan-graveknight-boss')!,x:2,y:2,zFt:0,actionsRemaining:3,conditions:[]};
 const hammer=captain.weapons.find(w=>w.name==='Warhammer')!;
 const fist=captain.weapons.find(w=>w.name==='Fist')!;
 assert.equal(hammer.group,'hammer');
 assert.equal(publishedMonsterCriticalDC(captain,hammer),22);
 assert.equal(publishedMonsterCriticalDC({...captain,monsterSaveRoot:undefined},hammer),undefined);
 assert.equal(criticalSpecializationActive(captain,fist),false);
 const tileMap=buildTileMap([]);
 const strike={...g,encounter,tileMap,turnOwnerId:captain.id,defensiveWindows:false,outcomeWindows:false};
 const geometry={encounter,tileMap,strike};
 for(const [fortitude,prone] of [[0,true],[30,false]] as const){
  const victim={...target,x:1,y:2,zFt:0,ac:17,currentHp:999,maxHp:999,saves:{...target.saves,fortitude}};
  const snapshot=initialCombatantSnapshot([captain,victim]);
  const hit=dispatchCombatAction(snapshot,strikeRequest('knight-crit-'+fortitude,captain.id,victim.id,hammer.id),0,geometry,{next:()=>0.5});
  assert.ok(hit.route.route==='resolver'&&hit.route.result.status==='completed',JSON.stringify(hit.route));
  const receipt=hit.snapshot.receipts.at(-1)!;
  assert.equal(receipt.events.find(e=>e.actionId==='critical-specialization'&&e.type==='check.after')?.data.dc,22);
  assert.equal(hit.snapshot.state[1].conditions.some(c=>c.name==='Prone'),prone);
  const damage=receipt.changes.find(c=>c.type==='strike.damage')!;
  const packets=damage.data.packets as unknown as {type:string;amount:number}[];
  assert.equal(packets.find(p=>p.type==='acid')?.amount,8);
  assert.equal(hit.snapshot.state[0].actionsRemaining,2);
  assert.equal(hit.snapshot.state[0].attacksThisTurn,1);
 }
 // A critical hit on a raised shield applies the extra 3d6 acid to the
 // shield alone; 12 rolled, minus 5 Hardness, without another HP packet.
 const shielded={...target,x:1,y:2,zFt:0,ac:15,currentHp:999,maxHp:999,saves:{...target.saves,fortitude:0},
   conditions:[{name:'Shield Raised' as const}],shieldHeld:true,shield:{name:'Test steel shield',acBonus:2,hardness:5,maxHp:20,currentHp:16,brokenThreshold:10}};
 const shieldedHit=dispatchCombatAction(initialCombatantSnapshot([captain,shielded]),strikeRequest('knight-corrosive',captain.id,shielded.id,hammer.id),0,geometry,{next:()=>0.5});
 assert.ok(shieldedHit.route.route==='resolver'&&shieldedHit.route.result.status==='completed',JSON.stringify(shieldedHit.route));
 assert.equal(shieldedHit.snapshot.state[1].shield?.currentHp,9);
 const shieldDamage=shieldedHit.snapshot.receipts.at(-1)?.changes.find(c=>c.id.endsWith(':corrosive:shield'));
 assert.equal(shieldDamage?.data.broken,true);
 assert.deepEqual(shieldDamage?.data.dice,[4,4,4]);
 assert.deepEqual(abilityGreenlightIssues(captain,captain.abilities!.find(a=>a.name==='Weapon Master')!,encounter),[]);
 assert.deepEqual(abilityGreenlightIssues(captain,captain.abilities!.find(a=>a.name==='Reactive Strike')!,encounter),[]);
 assert.match(abilityGreenlightIssues(captain,captain.abilities!.find(a=>a.name==='Ruinous Weapons')!,encounter)?.[0]??'',/^Native printed striking dice/);
 console.log('Graveknight Weapon Master: owned Hammer specialization, Fortitude success/failure, native action/MAP and ruinous acid damage passed.');
}


// Explicit user DNI excludes both source-owned mirror abilities but preserves
// the pinned record, reusable damage kernel and ordinary attacks.
import {isDniEmbeddedAbility} from '../src/lib/compendium/contentDni';
import {resolvePublishedObjectStrikeActivity} from '../src/lib/rules/integration/publishedObjectStrikeActivity';
import {resolveObjectStrikeSeries} from '../src/lib/rules/integration/objectStrike';
import {resolveObjectDamage} from '../src/lib/rules/resolution/objectDurability';
import {objectStrikeActivityRequest} from '../src/lib/rules/integration/battlefieldObjectStrike';
{
 const excluded=['Wreck','Hatred of Mirrors'];
 const printed=lookupCreature(root)!.abilities.filter(a=>excluded.includes(a.name));
 assert.equal(printed.length,2);
 for(const name of excluded){
  assert.ok(isDniEmbeddedAbility(root,name));
  assert.equal(isDniEmbeddedAbility('other-root',name),false);
  assert.ok(actor.abilities!.some(a=>a.name===name));
  assert.ok(enc.enemies.find(e=>e.id===actor.sourceEnemyId)!.abilities.some(a=>a.name===name));
 }
 const stale:Combatant={...actor,x:11,y:18,zFt:0,attacksThisTurn:2,abilities:[...actor.abilities!],conditions:[{name:'Item Provocation',sourceId:root+'/item:983mBG3qwmzQKGS2',applicationId:'old'}]};
 assert.ok(lookupCreature(root)!.spells.some(s=>s.name==='Demonic Pact'));
 assert.ok(isDniMonsterAbility(root,actor.abilities!.find(a=>a.name==='Demonic Pact')!));
 const mitflitRoot='pathfinder-monster-core:kkAllKGsVCZVGFpf';
 const mitflit=instantiateCreature({compendiumId:mitflitRoot,id:'mitflit-dni',spawnX:0,spawnY:0});
 assert.ok(lookupCreature(mitflitRoot)!.spells.some(s=>s.name.startsWith('Speak with Animals')));
 assert.ok(isDniMonsterAbility(mitflitRoot,mitflit.abilities.find(a=>a.name.startsWith('Speak with Animals'))!));
 assert.ok(mitflit.abilities.some(a=>a.name==='Bane'));
 const holder:Combatant={...target,x:12,y:18,carriedItems:[{id:'mirror',name:'Mirror',equipmentSourceId:'equipment:6cyw0yK91cNsbvSK',hands:1,drawAllowed:true}],heldItemHands:{mirror:1}};
 assert.equal(heldItemVulnerability(stale,[stale,holder],{kind:'attack',attackerId:holder.id}),undefined);
 assert.deepEqual(itemProvocationWillDefenseModifiers(stale,'demoralize'),[]);
 const tiles=buildTileMap(enc.terrainTiles);
 const geometry={...g,encounter:enc,tileMap:tiles,turnOwnerId:stale.id,defensiveWindows:false,outcomeWindows:false};
 const ground={encounter:enc,tileMap:tiles,strike:geometry};
 const start=initialCombatantSnapshot([stale]);
 const rejected=dispatchCombatAction(start,objectStrikeActivityRequest('removed-object-action',stale.id,11,19),0,ground,{next:()=>{throw Error('DNI action rolled');}});
 assert.equal(rejected.snapshot.revision,start.revision);
 const object={id:'object-fixture',sourceId:'fixture:durable-object',kind:'unattended' as const,ac:20,distanceFt:5,lineOfEffect:true,criticalImmune:true,precisionImmune:true};
 assert.equal(resolvePublishedObjectStrikeActivity(stale,enc,object,()=>{throw Error('DNI ability rolled');}),undefined);
 const claw=actor.weapons.find(w=>w.name.toLowerCase()==='claw')!;
 assert.ok(claw);
 const result=resolveObjectStrikeSeries(stale,[claw.id,claw.id],object,enc,s=>s===20?10:4,{cost:1,map:'exempt',combine:true})!;
 assert.equal(result.actor.actionsRemaining,2);
 assert.equal(result.actor.attacksThisTurn,2);
 assert.deepEqual(result.strikes.map(s=>s.check.degree),['success','success']);
 assert.equal(result.amount,24);
 assert.equal(resolveObjectDamage({hp:30,maxHp:30,hardness:5,brokenThreshold:15},result.amount).hpLost,19);
 console.log('Abrikandilu DNI excludes both live and stale-source abilities; generic object Strikes remain available.');
}

import {isDniMonsterAbility} from '../src/lib/monsterSpells';
import {enemyAbilityIssue} from '../src/lib/rules/combat/enemyAbilityLimits';
import {defenseActor} from './monster-rules.traits-defenses-and-source-facts.cases';
{
 const mitflit=defenseActor('Mitflit');
 const i=mitflit.abilities!.findIndex(a=>a.name==='Prestidigitation');
 const a=mitflit.abilities![i];
 assert.ok(a);
 assert.ok(isDniMonsterAbility(mitflit.monsterSaveRoot!.parentId,a));
 assert.equal(enemyAbilityIssue(mitflit,a,i,'test',1),'DNI: excluded from gameplay');
 assert.deepEqual(abilityGreenlightIssues(mitflit,a,enc),['DNI: excluded from gameplay; no replacement required']);
 // An embedded exclusion follows its exact root and ability name, so a declared
 // spell id cannot bring it back and other creatures are unaffected.
 const pact={...a,name:'Demonic Pact',publishedSpellSourceId:'spells:unrelated'};
 assert.equal(isDniMonsterAbility('pathfinder-monster-core-2:zfy0YOxEAMaeHAWI',pact),true);
 assert.equal(isDniMonsterAbility('npc:unrelated',pact),false);
 const speech=mitflit.abilities!.find(a=>a.name.startsWith('Speak with Animals'))!;
 assert.equal(isDniMonsterAbility(mitflit.monsterSaveRoot!.parentId,speech),true);
 assert.equal(isDniMonsterAbility(mitflit.monsterSaveRoot!.parentId,mitflit.abilities!.find(a=>a.name==='Bane')!),false);
}

import {S5_WHARF_SHAKEDOWN_ENCOUNTER as lureEncounter} from '../src/data/sessionFive';
import {previewEndTurn,endTurnRequest} from '../src/lib/rules/integration/nativeTurnBoundary';
import {temporaryImmunityActivity} from '../src/lib/rules/effects/temporaryImmunity';
import {combatActionRestrictions} from '../src/lib/rules/integration/combatConditionProjection';
import {creatureFormRequest,creatureForm} from '../src/lib/rules/integration/creatureForms';
import {mountRequest} from '../src/lib/rules/integration/mountAction';
import {compelledApproachAction,reconcileApproachGrants,recoverApproachGrants} from '../src/lib/rules/integration/approachCompulsionLifecycle';
{
 const kelpie={...initializeCombatants([],lureEncounter,[]).find(c=>c.sourceEnemyId==='s5-wharf-kelpie-1')!,x:4,y:1,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0};
 const hero={...target,id:'lured',x:1,y:1,zFt:0,level:4,saves:{fortitude:7,reflex:7,will:7}};
 const geometry={...g,encounter:lureEncounter,turnOwnerId:kelpie.id,tileMap:buildTileMap([]),nowSeconds:60};
 const key='monster-save:pathfinder-monster-core-2:QAa0xdLT9cBxw2zh/captivating-lure';
 const profile=bindPublishedMonsterSave(kelpie,key,geometry);assert.ok(profile,'exact placed Kelpie source');
 const run=(random:number,subject=hero)=>{
  const request=reviewedSaveAbilityRequest('lure-'+random,kelpie.id,key,{kind:'direct',targetId:subject.id});
  const out=routePublishedMonsterSave(initialCombatantSnapshot([kelpie,subject]),request,geometry,{next:()=>random});
  assert.ok(out.kind==='native'&&out.result.status==='completed',JSON.stringify(out.kind==='unsupported'?out.reason:out.result.status));
  assert.equal(out.result.snapshot.state[0].actionsRemaining,1);
  return out.result.snapshot.state;
 };
 const failed=run(.5),grant=failed[1].conditions.find(c=>c.compelledApproach)!;
 assert.equal(grant.compelledApproach?.avoidWater,true);assert.equal(grant.sourceId,kelpie.id);
 // Use the same source grant in the actual ordinary movement transaction.
 const movementGeometry={encounter:lureEncounter,tileMap:geometry.tileMap,strike:{...geometry,turnOwnerId:hero.id},movementConsequences:{encounterLevel:4,hazardsDisabled:false,turnOwnerId:hero.id}};
 const turnGeometry={turnOwnerId:hero.id,round:1,encounterId:lureEncounter.id,sizeGeometry:{encounter:lureEncounter,tileMap:geometry.tileMap},approachGeometry:movementGeometry};
 const start=initialCombatantSnapshot(failed);
 const move=compelledApproachAction(start.state,hero.id,movementGeometry,'lure-mandatory-move');
 assert.ok(move,'an affordable approach action is available');
 assert.equal(previewEndTurn(start,endTurnRequest('lure-end-before-move',hero.id),turnGeometry).allowed,false);
 const moved=dispatchCombatAction(start,move,start.revision,movementGeometry,{next:()=>.95});
 assert.ok(moved.route.route==='resolver'&&moved.route.result.status==='completed',JSON.stringify(moved.route));
 assert.equal(moved.snapshot.state[1].actionsRemaining,hero.actionsRemaining-1);
 const mount=compelledApproachAction(moved.snapshot.state,hero.id,movementGeometry,'lure-next-move');
 assert.equal(mount?.actionId,'basic:mount','arrival requires mounting the attractive steed');
 assert.equal(previewEndTurn(moved.snapshot,endTurnRequest('lure-end-before-mount',hero.id),turnGeometry).allowed,false);
 const mounted=dispatchCombatAction(moved.snapshot,mount!,moved.snapshot.revision,movementGeometry,{next:()=>.95});
 assert.ok(mounted.route.route==='resolver'&&mounted.route.result.status==='completed',JSON.stringify(mounted.route));
 const [steed,rider]=mounted.snapshot.state;
 assert.equal(rider.mountedOnId,steed.id);assert.equal(steed.mountedRiderId,rider.id);
 assert.equal(steed.masterCombatantId,undefined);assert.equal(rider.actionsRemaining,hero.actionsRemaining-2);
 assert.equal(steed.actionsRemaining,failed[0].actionsRemaining);
 const steedGeometry={...movementGeometry,strike:{...geometry,turnOwnerId:steed.id},movementConsequences:{encounterLevel:4,hazardsDisabled:false,turnOwnerId:steed.id}};
 const carry=dispatchCombatAction(mounted.snapshot,moveRequest('kelpie-carry',steed.id,'stride',steed.x+1,steed.y),mounted.snapshot.revision,steedGeometry,{next:()=>.95});
 assert.ok(carry.route.route==='resolver'&&carry.route.result.status==='completed',JSON.stringify(carry.route));
 assert.equal(carry.snapshot.state[1].x,steed.x+1);assert.equal(carry.snapshot.state[1].actionsRemaining,rider.actionsRemaining);
 assert.equal(carry.snapshot.state[0].actionsRemaining,steed.actionsRemaining-1);

 assert.equal(previewEndTurn(mounted.snapshot,endTurnRequest('lure-end-after-mount',hero.id),turnGeometry).allowed,true);
 const altered=dispatchCombatAction(initialCombatantSnapshot([kelpie,hero]),creatureFormRequest('kelpie-person',kelpie.id,'humanoid','Small'),0,{encounter:lureEncounter,tileMap:geometry.tileMap,strike:geometry},{next:()=>.95});
 assert.ok(altered.route.route==='resolver'&&altered.route.result.status==='completed',JSON.stringify(altered.route));
 const person=altered.snapshot.state[0];assert.equal(creatureForm(person),'humanoid');assert.equal(person.size,'Small');assert.equal(person.actionsRemaining,2);
 assert.equal(person.speedFt,kelpie.speedFt);assert.deepEqual(person.weapons,kelpie.weapons);
 assert.equal(compelledApproachAction([person,{...failed[1],x:3,y:1}],hero.id,movementGeometry,'lure-humanoid-wait'),undefined);
 // An ordinary dismount becomes legal after the source's captivation ends.
 const freed=initialCombatantSnapshot([steed,{...rider,conditions:[],actionsRemaining:3}]);
 const down=dispatchCombatAction(freed,mountRequest('lure-dismount',hero.id,steed.id,true),0,movementGeometry,{next:()=>.95});
 assert.ok(down.route.route==='resolver'&&down.route.result.status==='completed',JSON.stringify(down.route));
 assert.equal(down.snapshot.state[1].mountedOnId,undefined);
 console.log('Placed Kelpie: compulsory native approach and Mount, independent rider ownership, Change Shape footprint and Dismount verified.');
 assert.equal(compelledApproachAction([failed[0],{...failed[1],actionsRemaining:0}],hero.id,movementGeometry,'lure-spent'),undefined);

 assert.ok(combatActionRestrictions(failed[1],{id:'basic:strike',traits:['attack']}).length);
 assert.equal(reconcileApproachGrants([{...failed[0],defeated:true},failed[1]])[1].conditions.some(c=>c.compelledApproach),false);
 const successful=run(.8);
 assert.equal(successful[1].conditions.find(c=>c.name==='Stupefied')?.value,1);
 assert.equal(temporaryImmunityActivity(successful[1].sourceScopedEffects??[],{sourceId:key,scope:'all-casters'},hero.id,kelpie.id,{nowSeconds:60}),true);
 assert.equal(temporaryImmunityActivity(successful[1].sourceScopedEffects??[],{sourceId:key,scope:'all-casters'},hero.id,kelpie.id,{nowSeconds:86460}),false);
 const repeat=reviewedSaveAbilityRequest('lure-repeat',kelpie.id,key,{kind:'direct',targetId:hero.id});
 assert.equal(routePublishedMonsterSave(initialCombatantSnapshot([kelpie,successful[1]]),repeat,geometry,{next:()=>{throw Error('Immune save must not roll');}}).kind,'unsupported');
 const critical=run(.05),criticalGrant=critical[1].conditions.find(c=>c.compelledApproach)!;
 assert.equal(criticalGrant.compelledApproach?.avoidWater,false);
 const pending={...critical[1],conditions:[{...criticalGrant,compelledApproach:{avoidWater:false,retryPending:true as const}}]};
 const released=recoverApproachGrants([critical[0],pending],hero.id,()=>20,()=>{});
 assert.equal(released[1].conditions.some(c=>c.compelledApproach),false);
}

import {S5_CUSTOMS_LOCKUP_ENCOUNTER as pipEncounter} from '../src/data/sessionFive';
import {chooseDiversionThenSneak,diversionThenSneakRequest,ownsDiversionThenSneak} from '../src/lib/rules/integration/diversionThenSneak';
{
 const pip={...initializeCombatants([],pipEncounter,[]).find(c=>c.sourceEnemyId==='s5-customs-smuggler-1')!,x:4,y:4,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:1};
 const hero={...target,id:'diversion-observer',x:5,y:4,zFt:0,perception:0,languages:pip.languages,level:4};
 const geometry={encounter:pipEncounter,tileMap:buildTileMap([]),strike:{...g,encounter:pipEncounter,tileMap:buildTileMap([]),turnOwnerId:pip.id},movementConsequences:{encounterLevel:4,hazardsDisabled:false,turnOwnerId:pip.id}};
 assert.ok(ownsDiversionThenSneak(pip),'actual Pip owns Distracting Escape');
 const selection=chooseDiversionThenSneak(pip,[pip,hero],geometry);assert.ok(selection,'legal diversion and Sneak');
 const start=initialCombatantSnapshot([pip,hero]);
 const request=diversionThenSneakRequest('pip-escape',pip.id,selection);
 const result=dispatchCombatAction(start,request,start.revision,geometry,{next:()=>.95});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 const after=result.snapshot.state[0];
 assert.equal(after.actionsRemaining,2);
 assert.equal(after.x,selection.x);assert.equal(after.y,selection.y);
 assert.equal(chooseDiversionThenSneak(after,result.snapshot.state,geometry),undefined,'once per round');
 const difficult={...hero,perception:99};
 const missed=dispatchCombatAction(initialCombatantSnapshot([pip,difficult]),request,0,geometry,{next:()=>.05});
 assert.ok(missed.route.route==='resolver'&&missed.route.result.status==='completed');
 assert.equal(missed.snapshot.state[0].actionsRemaining,2);assert.equal(missed.snapshot.state[0].x,pip.x);
}

import {S5_GILDED_BARNACLE_ENCOUNTER as captainEncounter} from '../src/data/sessionFive';
import {bindPublishedStrikeSeries,choosePublishedStrikeSeries,publishedStrikeSeriesRequest} from '../src/lib/rules/integration/publishedStrikeSeries';
{
 const captain={...initializeCombatants([],captainEncounter,[]).find(c=>c.sourceEnemyId==='s5-boss-captain-varnish')!,x:4,y:4,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0};
 const hero={...target,id:'dual-disarm-target',x:5,y:4,zFt:0,level:6,ac:10,currentHp:500,maxHp:500,weapons:[{...captain.weapons[0]}]};
 const geometry={encounter:captainEncounter,tileMap:buildTileMap([]),strike:{...g,encounter:captainEncounter,tileMap:buildTileMap([]),turnOwnerId:captain.id,defensiveWindows:false,outcomeWindows:false}};
 assert.equal(bindPublishedStrikeSeries(captain,geometry.strike)?.followup,'disarm');
 const choice=choosePublishedStrikeSeries(captain,[captain,hero],geometry.strike);assert.ok(choice);
 const request=publishedStrikeSeriesRequest('dual-disarm',captain.id,choice);
 const run=(victim:Combatant,n:number)=>dispatchCombatAction(initialCombatantSnapshot([captain,victim]),request,0,geometry,{next:()=>n});
 const result=run(hero,.95);
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 assert.equal(result.snapshot.state[0].actionsRemaining,1);
 assert.equal(result.snapshot.state[0].attacksThisTurn,3);
 assert.equal(result.snapshot.state[1].conditions.find(c=>c.name==='Disarmed')?.value,2);
 const miss=run({...hero,ac:99},.05);
 assert.ok(miss.route.route==='resolver'&&miss.route.result.status==='completed');
 assert.equal(miss.snapshot.state[0].attacksThisTurn,2);
 assert.equal(miss.snapshot.state[1].conditions.some(c=>c.name==='Disarmed'),false);
 assert.deepEqual(abilityGreenlightIssues(captain,captain.abilities!.find(a=>a.name==='Dual Disarm')!,captainEncounter),[]);
 console.log('Actual Session 5 Captain Dual Disarm: two Strikes, conditional paid-child Disarm and deferred MAP.');
}

import {publishedEnemyPreparedSaveSpell,publishedPreparedSaveFact} from '../src/lib/monsterSpells';
{
 const watch={...initializeCombatants([],captainEncounter,[]).find(c=>c.sourceEnemyId==='s5-boss-tide-arcanist')!,x:4,y:4,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0};
 const hero={...target,id:'watch-slow-target',x:5,y:4,zFt:0,level:5,saves:{fortitude:0,reflex:0,will:0}};
 const geometry={...g,encounter:captainEncounter,tileMap:buildTileMap([]),turnOwnerId:watch.id,defensiveWindows:false,outcomeWindows:false};
 const ab=watch.abilities!.find(a=>a.name==='Slow')!;
 assert.equal(publishedPreparedSaveFact(watch.recallCreatureId!,'Slow')?.dailyUses,1);
 assert.ok(publishedEnemyPreparedSaveSpell(watch.recallCreatureId!,'Slow',5));
 assert.equal(ab.spell?.isInnate,false);
 const key=enemySaveSpellId(watch.sourceEnemyId!,ab);
 const d=bindPublishedMonsterSave(watch,key,geometry)!;assert.ok(d);
 assert.deepEqual(d.frequency,{kind:'scope',scope:'day',limit:1});
 const req=reviewedSaveAbilityRequest('watch-prepared-slow',watch.id,key,{kind:'direct',targetId:hero.id});
 const result=routePublishedMonsterSave(initialCombatantSnapshot([watch,hero]),req,geometry,{next:()=>.5});
 assert.ok(result.kind==='native'&&result.result.status==='completed');
 assert.equal(result.result.snapshot.state[0].actionsRemaining,1);
 assert.ok(result.result.snapshot.state[1].conditions.some(c=>c.name==='Slowed'));
 const next=result.result.snapshot.state.map(c=>c.id===watch.id?{...c,actionsRemaining:3}:c);
 assert.equal(routePublishedMonsterSave(initialCombatantSnapshot(next),req,geometry,{next:()=>{throw Error('spent preparation rolled')}}).kind,'unsupported');
 console.log('Placed Watchmage: prepared Slow native save, one use paid, recast rejected.');
}

import {S5_WHARF_SHAKEDOWN_ENCOUNTER as dustEncounter} from '../src/data/sessionFive';
import {attackWardIssue} from '../src/lib/rules/integration/attackWard';
{
 const draxie={...initializeCombatants([],dustEncounter,[]).find(c=>c.sourceEnemyId==='s5-wharf-draxie-1')!,x:4,y:4,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0};
 const a={...target,id:'dust-a',x:5,y:4,zFt:0,level:3,saves:{fortitude:0,reflex:0,will:0}},b={...a,id:'dust-b',x:6,y:4};
 const geometry={...g,encounter:dustEncounter,tileMap:buildTileMap([]),turnOwnerId:draxie.id,defensiveWindows:false,outcomeWindows:false};
 const key='monster-save:pathfinder-monster-core:UuQHd4v6gG8ONdCt/draxie-dust';
 const profile=bindPublishedMonsterSave(draxie,key,geometry);assert.equal(profile?.randomOutcomes?.length,4);
 const run=(branch:number)=>{
  const req=reviewedSaveAbilityRequest('dust-'+branch,draxie.id,key,{kind:'area',aim:{x:6,y:4}});
  // Recharge rolled at start; choose one shared branch, then both fail their Will saves.
  const tape=[.25,(branch-.5)/4,.3,.3];
  const result=routePublishedMonsterSave(initialCombatantSnapshot([draxie,a,b]),req,geometry,{next:()=>tape.shift()??.3});
  assert.ok(result.kind==='native'&&result.result.status==='completed',JSON.stringify(result));
  const state=result.result.snapshot.state;
  assert.equal(state[0].actionsRemaining,1);
  return state;
 };
 const charmed=run(1);for(const v of charmed.slice(1))assert.ok(v.conditions.some(c=>c.name==='Charmed'&&c.sourceId===draxie.id));
 assert.match(attackWardIssue(charmed,a.id,draxie.id,'1',true)??'',/Charmed/);
 assert.ok(run(2).slice(1).every(v=>!v.conditions.length),'DNI memory branch retains probability');
 assert.ok(run(3).slice(1).every(v=>v.conditions.some(c=>c.name==='Unconscious'&&c.magicalSleep)));
 assert.ok(run(4).slice(1).every(v=>v.conditions.some(c=>c.name==='Stupefied'&&c.value===2)&&v.conditions.some(c=>c.name==='Slowed')));
 console.log('Actual Draxie Dust: four shared rolled branches, cone recipients, and paid recharge.');
}

import {S5_COVE_PICKET_ENCOUNTER as picketEncounter} from '../src/data/sessionFive';
{
 const sniper={...initializeCombatants([],picketEncounter,[]).find(c=>c.sourceEnemyId==='s5-picket-sniper-1')!,x:4,y:4,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0};
 const a={...target,id:'bore-a',x:5,y:4,zFt:0,level:5,ac:20},b={...a,id:'bore-b',x:6,y:4};
 const geometry={encounter:picketEncounter,tileMap:buildTileMap([]),strike:{...g,encounter:picketEncounter,tileMap:buildTileMap([]),turnOwnerId:sniper.id,defensiveWindows:false,outcomeWindows:false}};
 assert.equal(bindPublishedStrikeSeries(sniper,geometry.strike)?.sharedShot,true);
 const choice=choosePublishedStrikeSeries(sniper,[sniper,a,b],geometry.strike);assert.ok(choice);
 const result=dispatchCombatAction(initialCombatantSnapshot([sniper,a,b]),publishedStrikeSeriesRequest('full-bore',sniper.id,choice),0,geometry,{next:()=>.5});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 const after=result.snapshot.state;
 assert.equal(after[0].actionsRemaining,1);assert.equal(after[0].attacksThisTurn,2);
 assert.equal(after[0].weapons.find(w=>w.name==='Arquebus')?.loaded,false);
 assert.ok(after[1].currentHp<a.currentHp);assert.equal(after[1].currentHp,after[2].currentHp);
 assert.equal(choosePublishedStrikeSeries(sniper,[sniper,a,{...b,x:8}],geometry.strike),undefined);
 assert.match(abilityGreenlightIssues(sniper,sniper.abilities!.find(a=>a.name==='Full Bore')!,picketEncounter)?.join(' ')??'',/Native ordinary shared attack/);
 console.log('Placed Sniper Full Bore: one shared attack and damage roll, adjacent targets, two MAP and unloaded weapon.');
}

import {initializeEncounterWithExploration} from '../src/lib/rules/combat/encounterInitialization';
import {moveRequest} from '../src/lib/rules/integration/basicCombatActions';
import {approachStrikeReactionCandidates} from '../src/lib/rules/integration/movementApproachStrikeReaction';
{
 const hero={...target,id:'ambush-target',x:11,y:23,zFt:0,level:5,ac:20};
 const eel:Combatant={...initializeCombatants([],picketEncounter,[]).find(c=>c.sourceEnemyId==='s5-picket-eel-1')!,conditions:[{name:'Undetected',vsId:hero.id}],reactionAvailable:true,attacksThisTurn:2,actionsRemaining:3};
 assert.equal(eel.initiativeStatistic,'stealth');
 assert.match(abilityGreenlightIssues(eel,eel.abilities!.find(a=>a.name==='Ambush')!,picketEncounter)?.join(' ')??'',/Native detection-gated/);
 const actualSetup=initializeEncounterWithExploration(createStarterRoster(2).filter(p=>p.id==='iconic-ezren'),picketEncounter,[],'none',[],{next:()=>.95});
 const actualEel=actualSetup.combatants.find(c=>c.sourceEnemyId==='s5-picket-eel-1')!;
 assert.equal(actualEel.initiativeStatistic,'stealth');
 assert.ok(actualEel.conditions.some(c=>c.name==='Undetected'));
 assert.equal(actualSetup.combatants.find(c=>c.sourceEnemyId==='s5-picket-sniper-1')?.initiativeStatistic,'perception');
 const tiles=buildTileMap(picketEncounter.terrainTiles??[]);
 const geometry={encounter:picketEncounter,tileMap:tiles,strike:{...g,encounter:picketEncounter,tileMap:tiles,turnOwnerId:hero.id,defensiveWindows:false,outcomeWindows:false},movementConsequences:{encounterLevel:5,hazardsDisabled:false,turnOwnerId:hero.id}};
 const req=moveRequest('moray-ambush',hero.id,'stride',10,23);
 const arrived={...hero,x:10};
 const event={id:'ambush-probe',transactionId:req.id,actorId:hero.id,actionId:req.actionId,targetIds:[],type:'movement.completed' as const,data:{movementCompleted:true}};
 assert.equal(approachStrikeReactionCandidates([{...eel,conditions:[]},arrived],event,geometry).length,0);
 assert.equal(approachStrikeReactionCandidates([{...eel,reactionAvailable:false},arrived],event,geometry).length,0);
 assert.equal(approachStrikeReactionCandidates([eel,arrived],event,geometry).length,1,JSON.stringify({eel:{x:eel.x,y:eel.y,z:eel.zFt,abilities:eel.abilities},hero:arrived}));
 let result=dispatchCombatAction(initialCombatantSnapshot([eel,hero]),req,0,geometry,{next:()=>.5});
 assert.ok(result.snapshot.pending,JSON.stringify(result.route));
 const choice=result.snapshot.pending!.choices.find(c=>c.actionId==='reaction:approach-strike:moray');
 assert.ok(choice);
 result=resumeCombatAction(result.snapshot,{id:'accept-moray-ambush',transactionId:req.id,windowId:result.snapshot.pending!.windowId,choiceId:choice.id},result.snapshot.revision,geometry,{next:()=>.5});
 assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed',JSON.stringify(result.route));
 const after=result.snapshot.state;
 assert.notDeepEqual([after[0].x,after[0].y],[eel.x,eel.y]);
 assert.equal(after[0].reactionAvailable,false);assert.equal(after[0].actionsRemaining,3);assert.equal(after[0].attacksThisTurn,2);
 assert.ok(after[1].currentHp<hero.currentHp);assert.equal(after[1].actionsRemaining,2);
 console.log('Actual placed Eel: detection-gated passing reaction, native Swim + jaws Strike, no off-turn attack or action debit.');
}

import {createCastReactionStart} from '../src/lib/rules/integration/spellCastReaction';
import {applyPreparedCounteractChange,preparedCounteractChoices,PREPARED_COUNTERACT,PREPARED_COUNTERACT_CHANGE} from '../src/lib/rules/integration/preparedCounteractReaction';
import type {PreparedAction} from '../src/lib/rules/core/actionResolver';
import {publishedPreparedSpellFacts} from '../src/lib/monsterSpells';
{
 const watch:Combatant={...initializeCombatants([],captainEncounter,[]).find(c=>c.sourceEnemyId==='s5-boss-tide-arcanist')!,x:4,y:4,zFt:0,conditions:[],reactionAvailable:true};
 const hero:Combatant={...target,id:'counter-escape-caster',x:5,y:4,zFt:0,level:5};
 const geo={...g,encounter:captainEncounter,tileMap:buildTileMap([]),turnOwnerId:hero.id,defensiveWindows:true};
 const spell=resolveSpellEntry('Disruptive Transfer',3,'arcane',5);
 assert.ok(spell.traits?.includes('teleportation'));
 const cast={rank:3,dc:20,traits:spell.traits??[],actions:spell.actions};
 assert.equal(publishedPreparedSpellFacts(watch.recallCreatureId!).length,7);
 let state=[watch,hero];
 for(let n=0;n<2;n++){
  const request={id:'prepared-counteract-'+n,actorId:hero.id,actionId:'spell:cast',targetIds:[hero.id]};
  const source={id:'spell:cast',kind:'spell' as const,name:spell.name};
  const definition={id:request.actionId,source,automation:'automated' as const,traits:{action:[]},costs:[],target:{kind:'self',min:1,max:1},effects:[]};
  const instance={id:request.id,rootId:request.id,actorId:hero.id,actionId:request.actionId,mode:'ordinary' as const};
  const prepared:PreparedAction={definition,context:{actorId:hero.id,actionId:request.actionId,source,targetIds:request.targetIds,traits:{},instance,options:[],facts:{}},costs:[],modifiers:[],exceptions:[]};
  const event={id:request.id+':cast-trigger',transactionId:request.id,actorId:hero.id,actionId:request.actionId,targetIds:[hero.id],type:'action.started' as const,instance,data:{window:'cast-counteract'}};
  assert.deepEqual(preparedCounteractChoices(state,event,{...cast,traits:[],actions:2},geo),[]);
  assert.deepEqual(preparedCounteractChoices(state,event,{...cast,rank:4},geo),[]);
  const mutate=(s:Readonly<Combatant[]>,c:import('../src/lib/rules/core/contracts').StateChange)=>{
   assert.equal(c.type,PREPARED_COUNTERACT_CHANGE);
   return applyPreparedCounteractChange(s,c,request,cast,geo);
  };
  const driver=createCastReactionStart({encounter:geo.encounter,tileMap:geo.tileMap,strike:geo},request,spell,false,mutate,()=>({status:'continue',changes:[],events:[],trace:[]}),cast);
  const start=driver.open(state,prepared,{next:()=>.95});
  assert.equal(start.status,'pending');if(start.status!=='pending')throw Error('missing counteract');
  const choice=start.choices.find(c=>c.actionId===PREPARED_COUNTERACT)!;assert.ok(choice);
  const result=driver.resume(state,prepared,start.continuation,{id:request.id+':accept',transactionId:request.id,windowId:start.windowId!,choiceId:choice.id},{next:()=>.95});
  assert.equal(result.status,'disrupted');
  for(const change of result.changes??[])state=mutate(state,change);
  assert.equal(state[0].reactionAvailable,false);
  state=state.map(a=>a.id===watch.id?{...a,reactionAvailable:true}:a);
 }
 const slow=state[0].abilities!.find(a=>a.name==='Slow')!;
 const slowReq=reviewedSaveAbilityRequest('counteract-spent-slow',watch.id,enemySaveSpellId(watch.sourceEnemyId!,slow),{kind:'direct',targetId:hero.id});
 assert.equal(routePublishedMonsterSave(initialCombatantSnapshot(state),slowReq,{...geo,turnOwnerId:watch.id},{next:()=>{throw Error('spent stock rolled')}}).kind,'unsupported');
 // The ordinary player spell route opens the same reaction before placement or Strike.
 const {createRecommendedDraft,buildCharacterSheetFromDraft}=await import('../src/lib/pf2eBuilderData');
 const {DIMENSIONAL_ASSAULT,dimensionalAssaultDestinations}=await import('../src/lib/rules/integration/magusDimensionalAssault');
 const {routeForceFling}=await import('../src/lib/rules/integration/nativeForceFling');
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Magus',1),subclassName:'Laughing Shadow',selectedFeats:[]});
 const spawned=initializeCombatants([sheet],captainEncounter,[]).find(c=>c.side==='pc')!;
 const focus=resolveSpellEntry('Dimensional Assault',1,'arcane',1,true);
 const magus={...spawned,x:1,y:4,zFt:0,conditions:[],actionsRemaining:3,focusSpells:[focus],focusPointsCurrent:1,spellstrikeSpent:true};
 const w={...watch,reactionAvailable:true};
 const scene={...geo,encounter:{...captainEncounter,ambientLight:'bright' as const},turnOwnerId:magus.id};
 const option=buildCastOptions(magus).find(o=>o.spell.publishedSpellSourceId===DIMENSIONAL_ASSAULT)!;
 const dest=dimensionalAssaultDestinations(magus,w,focus,[magus,w],scene)[0];
 assert.ok(option&&dest);
 const action={id:'actual-counter-escape',actorId:magus.id,actionId:DIMENSIONAL_ASSAULT,targetIds:[w.id],choices:{optionKey:option.key,rank:option.defaultRank??option.spell.rank,weaponId:dest.weaponId,programChoice:dest.key}};
 const begun=routeForceFling(initialCombatantSnapshot([magus,w]),action,scene,{next:()=>.99});
 assert.ok(begun.kind==='native'&&begun.result.status==='pending',JSON.stringify(begun));
 const pending=begun.result.pending,choice=pending.choices.find(c=>c.actionId===PREPARED_COUNTERACT);
 assert.ok(choice);
 const interrupted=routeForceFling(begun.result.snapshot,action,scene,{next:()=>.99},{id:'actual-counter-escape-choice',transactionId:action.id,windowId:pending.windowId,choiceId:choice.id});
 assert.ok(interrupted.kind==='native'&&interrupted.result.status==='disrupted',JSON.stringify(interrupted));
 assert.equal(interrupted.result.snapshot.state[0].x,magus.x);
 assert.equal(interrupted.result.snapshot.state[0].focusPointsCurrent,0);
 assert.equal(interrupted.result.snapshot.state[0].actionsRemaining,2);
 assert.equal(interrupted.result.snapshot.state[1].reactionAvailable,false);
 console.log('Placed Watchmage: shared cast-trigger counteract uses Haste then Slow; exhausted actual Slow rejected.');
}

import {ownedWeaponDelivery,weaponDeliveredSaveRequest} from '../src/lib/rules/integration/weaponDeliveredSave';
{
 const watch={...initializeCombatants([],captainEncounter,[]).find(c=>c.sourceEnemyId==='s5-boss-tide-arcanist')!,x:4,y:4,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0};
 const hero={...target,id:'spellbound-target',x:7,y:4,zFt:0,level:5,ac:20};
 const geometry={...g,encounter:captainEncounter,tileMap:buildTileMap([]),turnOwnerId:watch.id,defensiveWindows:false,outcomeWindows:false};
 const delivery=ownedWeaponDelivery(watch,geometry)!;assert.ok(delivery);
 const spell=watch.abilities!.find(a=>a.name==='Slow')!;
 const key=enemySaveSpellId(watch.sourceEnemyId!,spell);
 const request=reviewedSaveAbilityRequest('watch-spellbound',watch.id,key,{kind:'direct',targetId:hero.id});
 const req=weaponDeliveredSaveRequest(request,delivery.weaponId);
 const before=initialCombatantSnapshot([watch,hero]);
 assert.ok([...publishedMonsterSaveCandidates(before,watch.id,'spellbound-ai',geometry)].some(r=>r.choices?.deliveryWeaponId===delivery.weaponId&&r.actionId===key));
 for(const hit of [true,false]){
  const victim=hit?hero:{...hero,ac:99};
  const result=routePublishedMonsterSave(initialCombatantSnapshot([watch,victim]),req,geometry,{next:()=>hit?.5:.05});
  assert.ok(result.kind==='native'&&result.result.status==='completed',JSON.stringify(result));
  const [caster,after]=result.result.snapshot.state;
  assert.equal(caster.actionsRemaining,0);assert.equal(caster.attacksThisTurn,2);
  assert.equal(after.currentHp<hero.currentHp,hit);
  assert.equal(after.conditions.some(c=>c.name==='Slowed'),hit);
  assert.equal(routePublishedMonsterSave(initialCombatantSnapshot([{...caster,actionsRemaining:3},hero]),request,geometry,{next:()=>{throw Error('spent preparation rolled')}}).kind,'unsupported');
 }
 assert.equal(routePublishedMonsterSave(before,weaponDeliveredSaveRequest(request,'forged-weapon'),geometry,{next:()=>{throw Error('invalid weapon rolled')}}).kind,'unsupported');
 assert.equal(routePublishedMonsterSave(initialCombatantSnapshot([{...watch,abilities:watch.abilities!.filter(a=>a.name!=='Spellbound Strike')},hero]),req,geometry,{next:()=>{throw Error('missing owner rolled')}}).kind,'unsupported');

 const frost=watch.abilities!.find(a=>a.name==='Frostbite')!;
 assert.ok(frost,'placed Frostbite');
 const frostReq=weaponDeliveredSaveRequest(reviewedSaveAbilityRequest('watch-spellbound-frost',watch.id,enemySaveSpellId(watch.sourceEnemyId!,frost),{kind:'direct',targetId:hero.id}),delivery.weaponId);
 const fr=routePublishedMonsterSave(before,frostReq,geometry,{next:()=>.5});
 assert.ok(fr.kind==='native'&&fr.result.status==='completed',JSON.stringify(fr));
 assert.ok(fr.result.snapshot.receipts.at(-1)?.changes.some(c=>c.type==='ability.save-outcome'));
 // A failed save can pause for the victim's ordinary hero-point response.
 const pendingGeo={...geometry,defensiveWindows:true,outcomeWindows:true};
 const pending=routePublishedMonsterSave(initialCombatantSnapshot([watch,{...hero,heroPoints:1}]),req,pendingGeo,{next:()=>.5});
 assert.ok(pending.kind==='native'&&pending.result.status==='pending',JSON.stringify(pending));
 const ps=pending.result.snapshot;
 const resumed=routePublishedMonsterSave(ps,req,pendingGeo,{next:()=>.5},{id:'spellbound-decline',transactionId:req.id,windowId:ps.pending!.windowId,choiceId:null});
 assert.ok(resumed.kind==='native'&&resumed.result.status==='completed',JSON.stringify(resumed));
 assert.equal(resumed.result.snapshot.state[0].attacksThisTurn,2);
 assert.equal(resumed.result.snapshot.state[0].actionsRemaining,0);
 assert.match(abilityGreenlightIssues(watch,watch.abilities!.find(a=>a.name==='Spellbound Strike')!,captainEncounter)?.join(' ')??'',/Native single-target save spell delivery verified/);
 console.log('Actual Watchmage Spellbound Strike: native hit delivers Slow, miss still consumes stock, paid three actions and two MAP.');
}

import {recoverLiveActorTurn} from '../src/lib/rules/combat/conditionState';
import {ownedPreparedCasts} from '../src/lib/rules/integration/publishedPreparedCast';
import {publishedPreparedCandidates} from '../src/lib/rules/integration/publishedPreparedCandidates';
import {compiledAllocatedSpellRequest,previewCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {routeNativeDamageRequest} from '../src/lib/rules/integration/nativeDamageRequest';
{
 const watch={...initializeCombatants([],captainEncounter,[]).find(c=>c.sourceEnemyId==='s5-boss-tide-arcanist')!,x:4,y:4,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0};
 const hero={...target,id:'shared-cast-target',x:7,y:4,zFt:0,level:5,ac:20};
 const geo={...g,encounter:{...captainEncounter,ambientLight:'bright' as const},tileMap:buildTileMap([]),turnOwnerId:watch.id,defensiveWindows:false,outcomeWindows:false};
 const before=initialCombatantSnapshot([watch,hero]);
 const spells=ownedPreparedCasts(watch,geo);
 for(const [name,cost] of [['Force Barrage',3],['Sure Strike',1],['See the Unseen',2],['Haste',2]] as const){
  const row=spells.find(r=>r.spell.name===name)!;assert.ok(row,name);
  const selection={actorId:watch.id,optionKey:row.optionKey,rank:row.spell.rank,actionCost:cost};
  const req=name==='Force Barrage'?compiledAllocatedSpellRequest('prepared-'+name,selection,[hero.id,hero.id,hero.id]):compiledEffectSpellRequest('prepared-'+name,selection,watch.id);
  const preview=previewCompiledEffectSpell(before,req,geo);
  assert.ok(preview.allowed,JSON.stringify({name,issues:preview.issues}));
  const result=routeNativeDamageRequest(before,req,geo,{next:()=>.5})?.route;
  assert.ok(result?.kind==='native'&&result.result.status==='completed',JSON.stringify({name,status:result?.kind==='native'?result.result.status:result}));
  const after=result.result.snapshot.state;
  assert.equal(after[0].actionsRemaining,3-cost);
  if(name==='Force Barrage')assert.equal(after[1].currentHp,92);
  else if(name==='Sure Strike')assert.ok(after[0].conditions.some(c=>c.name==='Sure Strike'));
  else if(name==='Haste'){
   assert.deepEqual(after[0].conditions.find(c=>c.name==='Quickened')?.extraActions,['stride','strike']);
   const quick={...recoverLiveActorTurn(after[0]),actionsRemaining:0};
   assert.equal(quick.quickenedAction,true);
   const decision=decideEnemyAction(quick,[quick,hero],captainEncounter,geo.tileMap,1,[],[],{encounter:captainEncounter,tileMap:geo.tileMap,strike:geo});
   assert.equal(decision.type,'strike');
   const result=dispatchCombatAction(initialCombatantSnapshot([quick,hero]),{id:'quickened-strike',actorId:quick.id,actionId:'basic:strike',targetIds:[hero.id],choices:{weaponId:decision.weapon!.id}},0,{encounter:captainEncounter,tileMap:geo.tileMap,strike:geo},{next:()=>.5});
   assert.ok(result.route.route==='resolver'&&result.route.result.status==='completed');
   assert.equal(result.snapshot.state[0].quickenedAction,false);
  }
  else assert.ok(after[0].compiledEffects?.groups.some(v=>v.sourceId===row.spell.publishedSpellSourceId));
  assert.equal(previewCompiledEffectSpell(initialCombatantSnapshot([{...after[0],actionsRemaining:3},after[1]]),req,geo).allowed,false);
 }
 const ignition=spells.find(r=>r.spell.name==='Ignition')!;assert.ok(ignition);
 const fire=compiledEffectSpellRequest('watch-ignition',{actorId:watch.id,optionKey:ignition.optionKey,rank:ignition.spell.rank,actionCost:2,programChoice:'ranged'},hero.id);
 const castFire=routeNativeDamageRequest(before,fire,geo,{next:()=>.5})?.route;
 assert.ok(castFire?.kind==='native'&&castFire.result.status==='completed',JSON.stringify(castFire?.kind==='native'?{status:castFire.result.status,issues:'issues' in castFire.result?castFire.result.issues:undefined}:castFire));
 const defender:Combatant={...hero,className:'Magus',size:'Small',level:8,feats:[retaliationFeat],spellstrikeSpent:true,ac:38,heroPoints:0,reactionAvailable:false};
 const missBefore=initialCombatantSnapshot([watch,defender]);
 const missGeo={...geo,defensiveWindows:true,outcomeWindows:true};
 const missed=routeNativeDamageRequest(missBefore,fire,missGeo,{next:()=>.01})?.route;
 assert.ok(missed?.kind==='native'&&missed.result.status==='pending',JSON.stringify(missed));
 const missPrompt=pendingCombatPrompt(missed.result.snapshot)!;
 assert.equal(missPrompt.choices[0].actionId,SPELL_RETALIATION);
 const accepted=routeNativeDamageRequest(missed.result.snapshot,fire,missGeo,{next:()=>.01},combatPromptDecision(missPrompt,missPrompt.choices[0].id))?.route;
 assert.ok(accepted?.kind==='native'&&accepted.result.status==='completed',JSON.stringify(accepted));
 assert.equal(accepted.result.snapshot.state[1].spellstrikeSpent,false);
 assert.equal(accepted.result.snapshot.state[1].reactionAvailable,false);
 assert.equal(accepted.result.snapshot.state[1].actionsRemaining,defender.actionsRemaining);
 const skip=routeNativeDamageRequest(missed.result.snapshot,fire,missGeo,{next:()=>.01},combatPromptDecision(missPrompt,null))?.route;
 assert.ok(skip?.kind==='native'&&skip.result.status==='completed');
 assert.equal(skip.result.snapshot.state[1].spellstrikeSpent,true);
 const captureDefender={...defender,reactionAvailable:true,feats:[retaliationFeat,classifyImportedFeat('Capture Magic','Class',8)],stanceState:classStanceState('Arcane Cascade')};
 const captureBefore=initialCombatantSnapshot([watch,captureDefender]);
 const captureMiss=routeNativeDamageRequest(captureBefore,fire,missGeo,{next:()=>.01})?.route;
 assert.ok(captureMiss?.kind==='native'&&captureMiss.result.status==='pending');
 const rechargePrompt=pendingCombatPrompt(captureMiss.result.snapshot)!;
 assert.equal(rechargePrompt.choices[0].actionId,SPELL_RETALIATION);
 const captureOffer=routeNativeDamageRequest(captureMiss.result.snapshot,fire,missGeo,{next:()=>.01},combatPromptDecision(rechargePrompt,rechargePrompt.choices[0].id))?.route;
 assert.ok(captureOffer?.kind==='native'&&captureOffer.result.status==='pending',JSON.stringify(captureOffer?.kind==='native'?captureOffer.result.status:captureOffer));
 const capturePrompt=pendingCombatPrompt(captureOffer.result.snapshot)!;
 assert.equal(capturePrompt.choices[0].actionId,CAPTURE_MAGIC);
 const captured=routeNativeDamageRequest(captureOffer.result.snapshot,fire,missGeo,{next:()=>.01},combatPromptDecision(capturePrompt,capturePrompt.choices[0].id))?.route;
 assert.ok(captured?.kind==='native'&&captured.result.status==='completed',JSON.stringify(captured?.kind==='native'&&'issues' in captured.result?captured.result.issues:captured?.kind));
 assert.equal(captured.result.snapshot.state[1].spellstrikeSpent,false);
 assert.equal(captured.result.snapshot.state[1].reactionAvailable,false);
 assert.equal(spellDamageResistance(captured.result.snapshot.state[1]),spellDamageResistance(captureDefender)+2);
 const fired=castFire.result.snapshot.state;
 assert.equal(fired[0].attacksThisTurn,1);assert.ok(fired[1].currentHp<hero.currentHp);
 assert.ok(previewCompiledEffectSpell(initialCombatantSnapshot([{...fired[0],actionsRemaining:3,attacksThisTurn:0},hero]),fire,geo).allowed);
 assert.ok([...publishedPreparedCandidates(before,watch.id,'shared-cast-ai',geo)].length);
 for(const name of ['Haste','Sure Strike','Force Barrage','See the Unseen','Ignition'])assert.deepEqual(abilityGreenlightIssues(watch,watch.abilities!.find(a=>a.name===name)!,captainEncounter),[],name);
 console.log('Placed Watchmage: existing compiled Force Barrage, Sure Strike, See the Unseen, and Haste with shared preparation stock, plus at-will Ignition.');
}

import {getTargetVisibilityState} from '../src/lib/rules/combat/visibility';
import {conditionOwnedSpeedModifiers} from '../src/lib/rules/integration/conditionDependencies';
import {escapeChoices,settleEscapeConditions} from '../src/lib/rules/integration/conditionRecoveryActions';
{
 const watch={...initializeCombatants([],captainEncounter,[]).find(c=>c.sourceEnemyId==='s5-boss-tide-arcanist')!,x:4,y:4,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0};
 const hero={...target,id:'vine-target',x:7,y:4,zFt:0,level:5,ac:20};
 const geo={...g,encounter:{...captainEncounter,ambientLight:'bright' as const},tileMap:buildTileMap([]),turnOwnerId:watch.id,defensiveWindows:false,outcomeWindows:false};
 const vine=ownedPreparedCasts(watch,geo).find(r=>r.spell.name==='Tangle Vine')!;
 assert.ok(vine,'placed Watchmage owns Tangle Vine');
 assert.ok([...publishedPreparedCandidates(initialCombatantSnapshot([watch,hero]),watch.id,'vine-ai',geo)].some(r=>r.choices?.optionKey===vine.optionKey));
 const req=compiledEffectSpellRequest('watch-vine',{actorId:watch.id,optionKey:vine.optionKey,rank:vine.spell.rank,actionCost:2},hero.id);
 for(const [roll,name] of [[.5,'Escape-bound Speed Penalty'],[.99,'Immobilized']] as const){
  const cast=routeNativeDamageRequest(initialCombatantSnapshot([watch,hero]),req,geo,{next:()=>roll})?.route;
  assert.ok(cast?.kind==='native'&&cast.result.status==='completed',JSON.stringify(cast?.kind==='native'?{status:cast.result.status,issues:'issues' in cast.result?cast.result.issues:undefined}:cast));
  const [caster,victim]=cast.result.snapshot.state;
  assert.equal(caster.actionsRemaining,1);assert.equal(caster.attacksThisTurn,1);
  assert.equal(victim.currentHp,hero.currentHp);
  const condition=victim.conditions.find(c=>c.name===name)!;assert.ok(condition,JSON.stringify(victim.conditions));
  assert.equal(condition.spellDC,vine.statistic.spellDC);assert.equal(condition.durationRounds,2);
  assert.deepEqual(conditionOwnedSpeedModifiers(victim.conditions,true).map(m=>[m.type,m.value]),[['circumstance',-10]]);
  assert.equal(escapeChoices(victim,[caster,victim],()=>999)[0].dc,vine.statistic.spellDC);
  assert.equal(settleEscapeConditions(victim,condition,'success').conditions.length,0);
 }
 console.log('Placed Watchmage Tangle Vine: attack, exact DC, two-round rank-3 rider, all-Speed penalty, and Escape verified.');
}

{
 const watch={...initializeCombatants([],captainEncounter,[]).find(c=>c.sourceEnemyId==='s5-boss-tide-arcanist')!,x:4,y:4,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0};
 const hero={...target,id:'command-target',x:7,y:4,zFt:0,level:5,ac:20,reactionAvailable:true};
 const geo={...g,encounter:{...captainEncounter,ambientLight:'bright' as const},tileMap:buildTileMap([]),turnOwnerId:watch.id,defensiveWindows:false,outcomeWindows:false};
 const command=ownedPreparedCasts(watch,geo).find(r=>r.spell.name==='Command')!;
 assert.ok(command,'placed Watchmage owns Command');
 const request=compiledEffectSpellRequest('watch-command',{actorId:watch.id,optionKey:command.optionKey,rank:1,actionCost:2},hero.id);
 for(const [roll,actions] of [[.05,0],[.7,2],[.99,3]] as const){
  const cast=routeNativeDamageRequest(initialCombatantSnapshot([watch,hero]),request,geo,{next:()=>roll})?.route;
  assert.ok(cast?.kind==='native'&&cast.result.status==='completed',JSON.stringify(cast?.kind==='native'?{status:cast.result.status,issues:'issues' in cast.result?cast.result.issues:undefined}:cast));
  const [caster,victim]=cast.result.snapshot.state;
  assert.equal(caster.actionsRemaining,1);assert.equal(victim.currentHp,hero.currentHp);
  assert.equal(victim.reactionAvailable,actions===3);
  const recovered=recoverLiveActorTurn(victim);
  assert.equal(recovered.actionsRemaining,actions,JSON.stringify(victim.conditions));
  assert.equal(recovered.conditions.some(c=>c.name==='Compelled Wait'),false);
  assert.equal(recovered.reactionAvailable,true);
  assert.equal(recoverLiveActorTurn(recovered).actionsRemaining,3);
 }
 console.log('Placed Watchmage Command: stand-in-place command, single/all action expenditure and reaction lock verified.');
}

{
 const watch={...initializeCombatants([],captainEncounter,[]).find(c=>c.sourceEnemyId==='s5-boss-tide-arcanist')!,x:4,y:4,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0};
 const hero={...target,id:'dispel-target',x:7,y:4,zFt:0,level:5,ac:20};
 const geo={...g,encounter:{...captainEncounter,ambientLight:'bright' as const},tileMap:buildTileMap([]),turnOwnerId:watch.id,defensiveWindows:false,outcomeWindows:false};
 const spells=ownedPreparedCasts(watch,geo);
 const dispel=spells.find(r=>r.spell.name==='Dispel Magic')!;
 assert.ok(dispel);
 const req=compiledEffectSpellRequest('watch-dispel',{actorId:watch.id,optionKey:dispel.optionKey,rank:2,actionCost:2},hero.id);
 assert.equal(previewCompiledEffectSpell(initialCombatantSnapshot([watch,hero]),req,geo).allowed,false);
 const haste=spells.find(r=>r.spell.name==='Haste')!;
 const castHaste=compiledEffectSpellRequest('watch-haste-for-dispel',{actorId:watch.id,optionKey:haste.optionKey,rank:3,actionCost:2},hero.id);
 const initial=initialCombatantSnapshot([watch,{...hero,side:'enemy'}]);
 const applied=routeNativeDamageRequest(initial,castHaste,geo,{next:()=>.5})?.route;
 assert.ok(applied?.kind==='native'&&applied.result.status==='completed',JSON.stringify(applied));
 const buffed={...applied.result.snapshot.state[1],side:'pc' as const};
 assert.equal(buffed.conditions.find(c=>c.name==='Quickened')?.counteractTarget?.dc,haste.statistic.spellDC);
 const dispelSnap=initialCombatantSnapshot([watch,buffed]);
 const removed=routeNativeDamageRequest(dispelSnap,req,geo,{next:()=>.99})?.route;
 assert.ok(removed?.kind==='native'&&removed.result.status==='completed',JSON.stringify(removed));
 assert.equal(removed.result.snapshot.state[0].actionsRemaining,1);
 assert.equal(removed.result.snapshot.state[1].conditions.some(c=>c.name==='Quickened'),false);
 assert.equal(previewCompiledEffectSpell(initialCombatantSnapshot([{...removed.result.snapshot.state[0],actionsRemaining:3},buffed]),req,geo).allowed,false);
 const resisted=routeNativeDamageRequest(dispelSnap,req,geo,{next:()=>.01})?.route;
 assert.ok(resisted?.kind==='native'&&resisted.result.status==='completed');
 assert.ok(resisted.result.snapshot.state[1].conditions.some(c=>c.name==='Quickened'));
 // Add a real independently cast Slow to the same creature and verify the
 // AI selects the right effect, not the higher-rank or first-listed effect.
 const slow=watch.abilities!.find(a=>a.name==='Slow')!;
 const slowReq=reviewedSaveAbilityRequest('watch-slow-for-dispel',watch.id,enemySaveSpellId(watch.sourceEnemyId!,slow),{kind:'direct',targetId:hero.id});
 const slowed=routePublishedMonsterSave(initialCombatantSnapshot([watch,{...buffed,saves:{fortitude:0,reflex:0,will:0}}]),slowReq,geo,{next:()=>.5});
 assert.ok(slowed.kind==='native'&&slowed.result.status==='completed');
 const both=slowed.result.snapshot.state[1];
 const slowId=both.conditions.find(c=>c.name==='Slowed')?.applicationId;
 const hasteId=both.conditions.find(c=>c.name==='Quickened')?.applicationId;
 assert.ok(slowId&&hasteId);
 const allied=initialCombatantSnapshot([watch,{...both,side:'enemy' as const}]);
 const aid=[...publishedPreparedCandidates(allied,watch.id,'watch-dispel-ally',geo,'Dispel Magic')].find(r=>r.targetIds[0]===hero.id);
 assert.ok(aid);assert.equal(aid.choices?.programChoice,slowId);
 const cured=routeNativeDamageRequest(allied,aid,geo,{next:()=>.99})?.route;
 assert.ok(cured?.kind==='native'&&cured.result.status==='completed',JSON.stringify(cured));
 assert.ok(!cured.result.snapshot.state[1].conditions.some(c=>c.name==='Slowed'));
 assert.ok(cured.result.snapshot.state[1].conditions.some(c=>c.name==='Quickened'));
 const chosen=[...publishedPreparedCandidates(initialCombatantSnapshot([watch,both]),watch.id,'watch-dispel-foe',geo,'Dispel Magic')].find(r=>r.targetIds[0]===hero.id);
 assert.ok(chosen);assert.equal(chosen.choices?.programChoice,hasteId);
 const unbound={...aid,choices:{...aid.choices,programChoice:'not-owned'}};
 assert.equal(previewCompiledEffectSpell(allied,unbound,geo).allowed,false);
 console.log('Placed Watchmage Dispel Magic: original Haste application, ally Slow removal, selected opponent buff, rejection and prepared stock verified.');
}

import {RAW_CUSTOMS_LOCKUP_ENCOUNTER} from '../src/data/campaigns/starstone/sessionFiveEncounterPart01';
import {chooseNativeEnemyActivity} from '../src/lib/rules/integration/nativeDamageRequest';
import {publishedNpcDoseStockValid} from '../src/lib/rules/integration/publishedNpcDoses';
import {carriedItemCheckpointIssue} from '../src/lib/combatCarriedItems';
{
 const encounter=RAW_CUSTOMS_LOCKUP_ENCOUNTER;
 const spawned=initializeCombatants([],encounter,[]).find(c=>c.sourceEnemyId==='s5-customs-smuggler-1')!;
 const pip={...spawned,x:4,y:4,zFt:0,conditions:[],actionsRemaining:3,currentHp:spawned.maxHp-30};
 assert.ok(publishedNpcDoseStockValid(pip),JSON.stringify(pip.consumables));
 const hero={...target,id:'pocket-target',x:7,y:4,zFt:0};
 const strike={...g,encounter:{...encounter,ambientLight:'bright' as const},tileMap:buildTileMap([]),turnOwnerId:pip.id,defensiveWindows:false,outcomeWindows:false,nowSeconds:0};
 const geometry={encounter:strike.encounter,tileMap:strike.tileMap,strike};
 const before=initialCombatantSnapshot([pip,hero]);
 const decision=decideEnemyAction(pip,before.state,strike.encounter,strike.tileMap,1,[],[],geometry);
 assert.equal(decision.type,'draw');assert.ok(decision.carriedItemId);
 const draw=nativeEnemyDecisionRequest('pockets-draw',pip,decision)!;
 const drawn=dispatchCombatAction(before,draw,0,geometry,{next:()=>.5});
 assert.ok(drawn.route.route==='resolver'&&drawn.route.result.status==='completed',JSON.stringify(drawn.route));
 // Hidden Pockets is a free action, once each round.
 assert.equal(drawn.snapshot.state[0].actionsRemaining,3);
 const smokeLink=pip.carriedItems!.find(i=>i.name.startsWith('Smoke'))!,again=nativeEnemyDecisionRequest('pockets-again',pip,{type:'draw',carriedItemId:smokeLink.id})!;
 assert.equal(dispatchCombatAction(drawn.snapshot,again,drawn.snapshot.revision,geometry,{next:()=>.5}).snapshot.revision,drawn.snapshot.revision);
 const drink=chooseNativeEnemyActivity(drawn.snapshot,pip.id,'pockets-drink',strike)!;
 assert.equal(drink.actionId,'basic:use-healing-consumable');
 const healed=routeNativeDamageRequest(drawn.snapshot,drink,strike,{next:()=>.5})?.route;
 assert.ok(healed?.kind==='native'&&healed.result.status==='completed',JSON.stringify(healed));
 const after=healed.result.snapshot.state[0];
 assert.equal(after.actionsRemaining,2);assert.equal(after.currentHp,pip.currentHp+18);
 assert.equal(after.consumables?.[0].usedThisSession,1);assert.equal(after.freeHands,pip.freeHands);
 assert.equal(carriedItemCheckpointIssue([after],new Map()),undefined);
 assert.ok(!chooseNativeEnemyActivity(healed.result.snapshot,pip.id,'pockets-empty',strike));
 console.log('Placed Pip: finite pocket elixir, ordinary Draw and drink, healing, action cost, spent stock and checkpoint ownership verified.');
}

import {terrainConsumableRequest} from '../src/lib/rules/integration/terrainConsumables';
import {combatTerrainRoster,validateCombatTerrainHistory} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';
import {equipmentRequest} from '../src/lib/rules/integration/basicCombatActions';
{
 const encounter=RAW_CUSTOMS_LOCKUP_ENCOUNTER;
 const spawned=initializeCombatants([],encounter,[]).find(c=>c.sourceEnemyId==='s5-customs-smuggler-1')!;
 const pip={...spawned,x:4,y:4,zFt:0,conditions:[],actionsRemaining:3,currentHp:Math.floor(spawned.maxHp/2),consumables:spawned.consumables!.map(i=>i.healFormula?{...i,usedThisSession:i.quantity}:i)};
 const hero={...target,id:'smoke-target',x:7,y:4,zFt:0};
 const strike={...g,encounter:{...encounter,ambientLight:'bright' as const},tileMap:buildTileMap([]),turnOwnerId:pip.id,defensiveWindows:false,outcomeWindows:false,nowSeconds:0};
 const geometry={encounter:strike.encounter,tileMap:strike.tileMap,strike};
 const smoke=pip.consumables!.find(i=>i.equipmentSourceId==='equipment:MoBlVd36uD9xVvZC')!,link=pip.carriedItems!.find(i=>i.consumableId===smoke.id)!,fork=pip.weapons.find(w=>w.name==="Filcher's Fork")!;
 const before=initialCombatantSnapshot([pip,hero]);
 assert.equal(link.hands,2);assert.equal(pip.heldWeaponHands?.[fork.id],1);
 assert.equal(decideEnemyAction(pip,before.state,strike.encounter,strike.tileMap,1,[],[],geometry).type,'stow');
 const illegal=dispatchCombatAction(before,equipmentRequest('smoke-full',pip.id,'basic:draw',{kind:'item',itemId:link.id}),0,geometry,{next:()=>.5});
 assert.ok(illegal.route.route!=='resolver'||illegal.route.result.status!=='completed');
 const stowed=dispatchCombatAction(before,equipmentRequest('smoke-stow',pip.id,'basic:stow',{kind:'weapon',weaponId:fork.id}),0,geometry,{next:()=>.5});
 assert.ok(stowed.route.route==='resolver'&&stowed.route.result.status==='completed',JSON.stringify(stowed.route));
 assert.equal(decideEnemyAction(stowed.snapshot.state[0],stowed.snapshot.state,strike.encounter,strike.tileMap,1,[],[],geometry).type,'draw');
 const drawn=dispatchCombatAction(stowed.snapshot,equipmentRequest('smoke-draw',pip.id,'basic:draw',{kind:'item',itemId:link.id}),stowed.snapshot.revision,geometry,{next:()=>.5});
 assert.ok(drawn.route.route==='resolver'&&drawn.route.result.status==='completed',JSON.stringify(drawn.route));
 assert.equal(decideEnemyAction(drawn.snapshot.state[0],drawn.snapshot.state,strike.encounter,strike.tileMap,1,[],[],geometry).type,'terrain-consumable');
 const activated=dispatchCombatAction(drawn.snapshot,terrainConsumableRequest('smoke-use',pip.id,smoke.id,4,4),drawn.snapshot.revision,geometry,{next:()=>.5});
 assert.ok(activated.route.route==='resolver'&&activated.route.result.status==='completed',JSON.stringify(activated.route));
 const after=activated.snapshot.state[0];assert.equal(after.actionsRemaining,0);assert.equal(after.freeHands,2);assert.equal(after.consumables?.find(i=>i.id===smoke.id)?.usedThisSession,1);
 const cloud=combatTerrainRoster(activated.snapshot.state,strike.encounter)[0];assert.ok(cloud.concealment&&cloud.duration.remaining===10&&cloud.cells.some(c=>c.x===4&&c.y===4));
 validateCombatTerrainHistory(activated.snapshot.state,activated.snapshot.receipts,strike.encounter);
 assert.equal(carriedItemCheckpointIssue([after],new Map()),undefined);
 console.log('Placed Pip: two-handed finite Smoke Ball, paid Stow/Draw/Activate, source terrain and history verified.');
}


{
 const draxie={...initializeCombatants([],dustEncounter,[]).find(c=>c.sourceEnemyId==='s5-wharf-draxie-1')!,x:4,y:4,zFt:0,conditions:[],actionsRemaining:3,attacksThisTurn:0};
 const hero={...target,id:'draxie-light-target',x:9,y:4,zFt:0,level:5,saves:{fortitude:0,reflex:0,will:0}};
 const geo={...g,encounter:{...dustEncounter,ambientLight:'bright' as const},tileMap:buildTileMap([]),turnOwnerId:draxie.id,defensiveWindows:false,outcomeWindows:false};
 const initial=initialCombatantSnapshot([draxie,hero]);
 const reveal=ownedPreparedCasts(draxie,geo).find(r=>r.spell.name==='Revealing Light');
 assert.ok(reveal,JSON.stringify(ownedPreparedCasts(draxie,geo).map(r=>r.spell.name)));
 const request=[...publishedPreparedCandidates(initial,draxie.id,'draxie-reveal',geo,'Revealing Light')][0];
 assert.ok(request,'native area targeting for actual innate spell');
 const result=routeNativeDamageRequest(initial,request,geo,{next:()=>.2})?.route;
 assert.ok(result?.kind==='native'&&result.result.status==='completed');
 const [spent,victim]=result.result.snapshot.state;
 assert.equal(spent.actionsRemaining,1);
 assert.ok(victim.conditions.some(c=>c.name==='Dazzled'));
 assert.ok(victim.conditions.some(c=>c.name==='Revealing Light'));
 const concealed={...victim,conditions:[...victim.conditions,{name:'Concealed' as const}]};
 assert.equal(getTargetVisibilityState(draxie,concealed,geo.encounter,geo.tileMap,[],[]).state,'observed');
 assert.equal(previewCompiledEffectSpell(initialCombatantSnapshot([{...spent,actionsRemaining:3},hero]),request,geo).allowed,false);
 const light=ownedPreparedCasts(draxie,geo).find(r=>r.spell.name==='Light');
 assert.ok(light);
 const lightReq=compiledEffectSpellRequest('draxie-light',{actorId:draxie.id,optionKey:light.optionKey,rank:light.spell.rank,actionCost:2},draxie.id);
 const lighting=routeNativeDamageRequest(initial,lightReq,geo,{next:()=>.5})?.route;
 assert.ok(lighting?.kind==='native'&&lighting.result.status==='completed',JSON.stringify(lighting?.kind==='native'?lighting.result.status:lighting));
 assert.equal(lighting.result.snapshot.state[0].actionsRemaining,1);
 assert.ok(lighting.result.snapshot.state[0].conditions.some(c=>c.name==='Illumination'));
 const invis=ownedPreparedCasts(draxie,geo).find(r=>r.spell.name==='Invisibility');
 assert.ok(invis,JSON.stringify(ownedPreparedCasts(draxie,geo).map(r=>r.spell.name)));
 const invisReq=compiledEffectSpellRequest('draxie-invis',{actorId:draxie.id,optionKey:invis.optionKey,rank:invis.spell.rank,actionCost:2},draxie.id);
 const vanished=routeNativeDamageRequest(initial,invisReq,geo,{next:()=>.5})?.route;
 assert.ok(vanished?.kind==='native'&&vanished.result.status==='completed',JSON.stringify(vanished));
 const hidden=vanished.result.snapshot.state[0];
 assert.ok(hidden.conditions.some(c=>c.name==='Invisible'&&c.durationRounds===100&&c.affectedIds?.includes(hero.id)));
 assert.equal(hidden.actionsRemaining,1);
 assert.notEqual(getTargetVisibilityState(hero,hidden,geo.encounter,geo.tileMap,[],[]).state,'observed');
 const jaws=hidden.weapons.find(w=>w.name==='Jaws')!;
 const adjacent={...hero,x:hidden.x,y:hidden.y};
 const attacked=dispatchCombatAction(initialCombatantSnapshot([hidden,adjacent]),strikeRequest('draxie-invisible-strike',hidden.id,adjacent.id,jaws.id),0,{encounter:geo.encounter,tileMap:geo.tileMap,strike:geo},{next:()=>.01});
 assert.ok(attacked.route.route==='resolver'&&attacked.route.result.status==='completed',JSON.stringify(attacked.route));
 assert.ok(!attacked.snapshot.state[0].conditions.some(c=>c.name==='Invisible'),'hostile Strike ends ordinary invisibility after the check');

 const figment=ownedPreparedCasts(draxie,geo).find(r=>r.spell.name==='Figment');
 assert.ok(figment,JSON.stringify(ownedPreparedCasts(draxie,geo).map(r=>r.spell.name)));
 const figReq=compiledEffectSpellRequest('draxie-figment',{actorId:draxie.id,optionKey:figment.optionKey,rank:figment.spell.rank,actionCost:2},hero.id);
 const illusion=routeNativeDamageRequest(initial,figReq,geo,{next:()=>.99})?.route;
 assert.ok(illusion?.kind==='native'&&illusion.result.status==='completed',JSON.stringify(illusion));
 assert.equal(illusion.result.snapshot.state[0].actionsRemaining,1);
 assert.ok(illusion.result.snapshot.state[1].conditions.some(c=>c.name==='Diversion Alert'));
 console.log('Placed Draxie: compiled innate Revealing Light and at-will Light, area and daily stock verified.');
}

// Each of these is chosen on the placed enemy's own turn and settled by the registry.
{
 const five=await import('../src/data/campaigns/starstone/sessionFiveEncounterPart02'),six=await import('../src/data/campaigns/starstone/sessionSixEncounters');
 const fights=[RAW_CUSTOMS_LOCKUP_ENCOUNTER,...Object.values({...five,...six}).filter((e):e is typeof RAW_CUSTOMS_LOCKUP_ENCOUNTER=>!!e&&typeof e==='object'&&'enemies' in e)];
 const probe=(name:string)=>{for(const fight of fights){const actor=initializeCombatants([],fight,[]).find(c=>c.abilities?.some(a=>a.name===name));if(actor)return abilityGreenlightIssues(actor,actor.abilities!.find(a=>a.name===name)!,fight);}throw Error('Nobody has '+name);};
 for(const name of ['Blood Drain','Pharyngeal Jaws','Poison Tooth','Push or Pull 5 feet','Animal Shield','Swim Together'])assert.deepEqual(probe(name),[],name);
 assert.match(probe('Hidden Pockets')!.join(),/^Elixir and smoke ball drawn free/);
 assert.match(probe('Drench')!.join(),/^Ordinary fires go out/);
 console.log('Session 5 and 6 enemies use their own printed actions on their own turns.');
}
