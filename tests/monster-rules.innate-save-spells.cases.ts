import {equipmentRequest} from '../src/lib/rules/integration/basicCombatActions';
import {resolveWillDefenseDC,getEffectiveSave} from '../src/lib/rules/combat/statistics';
import {addInventoryItem} from '../src/lib/inventoryState';
import {ordinaryCombatItems} from '../src/lib/combatCarriedItems';
import {endTurnRequest,executeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import {heldItemVulnerability,HELD_ITEM_VULNERABILITY_DAMAGE} from '../src/lib/rules/integration/heldItemVulnerability';
import {createStarterRoster} from '../src/lib/pathbuilderParser';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {buildCastOptions} from '../src/lib/rules/spellcasting/castOptions';
import {compiledEffectSpellRequest,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {settleSaveOutcome} from '../src/lib/rules/integration/saveOutcomeSettlement';
import assert from 'node:assert/strict';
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


// Probe every projected ranked occurrence against the actual ownership path.
import {instantiateCreature,lookupCreature} from '../src/lib/bestiary';
import innateRows from '../src/data/compendium/creature-innate-spells.json';
let reviewed=0;
for(const [rootId,rows] of Object.entries(innateRows.records)){
 const creature=lookupCreature(rootId)!;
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
import {dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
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
 const {COUNTERSPELL_REACTION}=await import('../src/lib/rules/integration/counterspell');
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
  const choice=prompt.choices.find(c=>c.actionId===COUNTERSPELL_REACTION);
  assert.ok(choice,JSON.stringify(prompt.choices.map(c=>c.actionId)));
  const done=routePublishedMonsterSave(offered.result.snapshot,req,g,{next:()=>die},combatPromptDecision(prompt,accept?choice.id:null));
  assert.ok(done.kind==='native'&&done.result.status==='completed',JSON.stringify(done.kind==='native'?done.result.status:done));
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

// Source-owned held mirror inventory and ordinary weapon attack/end-turn damage.
{
 const scene={...enc,terrainTiles:[],ambientLight:'bright' as const};
 const demon:Combatant={...actor,x:2,y:2,zFt:0,conditions:[],currentHp:100,maxHp:100,reactionAvailable:false,ac:50};
 const pc=createStarterRoster(2).find(p=>p.id==='iconic-ezren')!;
 const item=addInventoryItem(pc,{name:'Mirror',equipmentSourceId:'equipment:6cyw0yK91cNsbvSK',carryState:'stowed'});
 assert.ok(item.ok);
 const mirror=ordinaryCombatItems(item.sheet).find(i=>i.equipmentSourceId==='equipment:6cyw0yK91cNsbvSK')!;
 assert.ok(mirror);
 const weapon={id:'mirror-probe-weapon',name:'Probe dagger',attackBonus:0,damageDice:1,damageDie:4,damageBonus:0,damageType:'piercing',reachFt:5,isRanged:false,reload:0,traits:[],group:'knife',propertyRunes:[]} as WeaponAttack;
 const holder:Combatant={...target,id:'mirror-holder',x:3,y:2,zFt:0,carriedItems:[mirror],heldItemHands:{[mirror.id]:1},weapons:[weapon],heldWeaponHands:{[weapon.id]:1},actionsRemaining:3,attacksThisTurn:0};
 const tiles=buildTileMap([]),geometry={...g,encounter:scene,tileMap:tiles,turnOwnerId:holder.id,defensiveWindows:false,outcomeWindows:false};
 const against=(a:Combatant,name:string,random:number)=>{
  const start=initialCombatantSnapshot([demon,a]);
  return dispatchCombatAction(start,strikeRequest(name,a.id,demon.id,weapon.id),0,{encounter:scene,tileMap:tiles,strike:geometry},{next:()=>random});
 };
 const miss=against(holder,'mirror-missed-strike',0.25);
 assert.ok(miss.route.route==='resolver'&&miss.route.result.status==='completed',JSON.stringify(miss.route.route==='resolver'&&miss.route.result.status==='rejected'?miss.route.result.issues:miss.route.route));
 const hit=miss.snapshot.state.find(c=>c.id===demon.id)!;
 assert.equal(hit.currentHp,98);
 assert.equal(miss.snapshot.receipts[0].changes.filter(c=>c.type===HELD_ITEM_VULNERABILITY_DAMAGE).length,1);
 assert.equal(miss.snapshot.state.find(c=>c.id===holder.id)?.actionsRemaining,2);
 const critical=against({...holder,weapons:[{...weapon,attackBonus:100}]},'mirror-critical-strike',0.999);
 assert.ok(critical.route.route==='resolver'&&critical.route.result.status==='completed');
 assert.equal(critical.snapshot.state[0].currentHp,86,'six mental damage, not doubled, and eight piercing damage');
 assert.equal(critical.snapshot.receipts[0].changes.filter(c=>c.type===HELD_ITEM_VULNERABILITY_DAMAGE).length,1);
 const mirrorChange=miss.snapshot.receipts[0].changes.find(c=>c.type===HELD_ITEM_VULNERABILITY_DAMAGE)!;
 assert.equal(applyStrikeChange([demon,holder],JSON.parse(JSON.stringify(mirrorChange)),undefined,scene.id,geometry)[0].currentHp,98);

 const stowed=against({...holder,heldItemHands:{}},'mirror-stowed',0.25);
 assert.equal(stowed.snapshot.state[0].currentHp,100);
 const spoof=against({...holder,carriedItems:[{...mirror,equipmentSourceId:undefined}]},'mirror-spoofed-label',0.25);
 assert.equal(spoof.snapshot.state[0].currentHp,100);
 const [wizard]=initializeCombatants([item.sheet],scene,[]).filter(c=>c.side==='pc');
 const projectile=resolveSpellEntry('Telekinetic Projectile',0,'arcane',2);
 const caster:Combatant={...wizard,level:2,x:6,y:2,zFt:0,actionsRemaining:3,attacksThisTurn:0,heroPoints:0,carriedItems:[mirror],heldItemHands:{[mirror.id]:1},spellcasters:wizard.spellcasters!.map(sc=>({...sc,spells:[projectile]}))};
 const option=buildCastOptions(caster).find(o=>o.usable&&o.spell.name===projectile.name)!;
 assert.ok(option);
 const selection={actorId:caster.id,optionKey:option.key,rank:option.defaultRank??option.spell.rank,actionCost:2 as const,programChoice:'slashing'};
 for(const held of [true,false]){
  const a=held?caster:{...caster,heldItemHands:{}};
  const result=executeCompiledEffectSpell(initialCombatantSnapshot([demon,a]),compiledEffectSpellRequest('mirror-spell-'+held,selection,demon.id),0,{...geometry,turnOwnerId:a.id},{next:()=>0.25});
  assert.equal(result.status,'completed',JSON.stringify(result.status==='rejected'?result.issues:result.status));
  assert.equal(result.snapshot.state[0].currentHp,held?98:100);
  assert.equal(result.snapshot.state[1].actionsRemaining,1);
  assert.equal(result.snapshot.state[1].attacksThisTurn,1);
  assert.equal(result.snapshot.receipts[0].changes.filter(c=>c.type===HELD_ITEM_VULNERABILITY_DAMAGE).length,held?1:0);
 }
 // A real paid Draw is an Interact; a visible exact mirror provokes the
 // source-owned conditional Will penalty without altering other Will saves.
 const drawer={...caster,heldItemHands:{},heldWeaponHands:{},freeHands:2,x:3,y:2};
 const drawG={...geometry,turnOwnerId:drawer.id};
 const draw=(foe:Combatant)=>dispatchCombatAction(initialCombatantSnapshot([foe,drawer]),equipmentRequest('mirror-draw-'+foe.conditions.length,drawer.id,'basic:draw',{kind:'item',itemId:mirror.id}),0,{encounter:scene,tileMap:tiles,strike:drawG},{next:()=>0.99});
 const provoked=draw(demon);
 assert.ok(provoked.route.route==='resolver'&&provoked.route.result.status==='completed',JSON.stringify(provoked.route));
 assert.equal(provoked.snapshot.state[1].actionsRemaining,2);
 const threatened=provoked.snapshot.state[0];
 assert.equal(resolveWillDefenseDC(threatened,'demoralize'),resolveWillDefenseDC(demon,'demoralize')-2);
 assert.equal(resolveWillDefenseDC(threatened,'coerce'),resolveWillDefenseDC(demon,'coerce')-2);
 assert.equal(resolveWillDefenseDC(threatened,'request'),resolveWillDefenseDC(demon,'request'));
 assert.equal(getEffectiveSave(threatened,'will'),getEffectiveSave(demon,'will'));
 const blind=draw({...demon,conditions:[{name:'Blinded'}]});
 assert.ok(blind.route.route==='resolver'&&blind.route.result.status==='completed');
 assert.equal(blind.snapshot.state[0].conditions.some(c=>c.name==='Item Provocation'),false);
 const turn=(a:Combatant)=>executeEndTurn(initialCombatantSnapshot([demon,a]),endTurnRequest('mirror-end-turn',demon.id),{turnOwnerId:demon.id,round:1,encounterId:scene.id,sizeGeometry:{encounter:scene,tileMap:tiles}},0,{next:()=>0.99});
 const adjacent=turn(holder);assert.equal(adjacent.status,'completed');assert.equal(adjacent.snapshot.state.find(c=>c.id===demon.id)?.currentHp,94);
 const distant=turn({...holder,x:5});assert.equal(distant.status,'completed');assert.equal(distant.snapshot.state.find(c=>c.id===demon.id)?.currentHp,100);
 assert.equal(heldItemVulnerability({...demon,monsterSaveRoot:undefined},[demon,holder],{kind:'attack',attackerId:holder.id}),undefined);
 console.log('Abrikandilu source-owned held mirror: native paid missed Strike and spell attack, stowed/spoof rejection, adjacent end-turn damage, distance and visible paid Interact Will penalty passed.');
}

import {resolvePublishedObjectStrikeActivity} from '../src/lib/rules/integration/publishedObjectStrikeActivity';
import {resolveObjectDamage} from '../src/lib/rules/resolution/objectDurability';
{
 // Actual campaign creature, not a fabricated claw weapon. The object
 // facts are a mechanical fixture; scene/inventory binding is separate.
 const wrecker={...actor,actionsRemaining:3,attacksThisTurn:2,conditions:[]};
 const object={id:'wreck-fixture',sourceId:'fixture:durable-object',kind:'unattended' as const,ac:20,distanceFt:5,lineOfEffect:true,criticalImmune:true,precisionImmune:true};
 const result=resolvePublishedObjectStrikeActivity(wrecker,enc,object,s=>s===20?10:4);
 assert.ok(result);
 assert.equal(result.actor.actionsRemaining,2);
 assert.equal(result.actor.attacksThisTurn,2);
 assert.deepEqual(result.strikes.map(s=>s.check.degree),['success','success']);
 assert.equal(result.amount,24);
 const damaged=resolveObjectDamage({hp:30,maxHp:30,hardness:5,brokenThreshold:15},result.amount);
 assert.equal(damaged.hpLost,19);
 assert.equal(damaged.object.hp,11);
 let checks=0;
 const partial=resolvePublishedObjectStrikeActivity(wrecker,enc,object,s=>s===20?++checks===1?1:10:4)!;
 assert.equal(partial.amount,12);
 assert.equal(resolvePublishedObjectStrikeActivity(wrecker,enc,{...object,kind:'held'},()=>{throw Error('Invalid held target rolled');}),undefined);
 console.log('Wreck object attack primitive: independent checks, one action, exempt MAP, combined Hardness passed.');
}

import {objectStrikeActivityRequest} from '../src/lib/rules/integration/battlefieldObjectStrike';
import {projectBattlefieldTiles} from '../src/lib/rules/integration/battlefieldObjects';
{
 const demon={...actor,x:11,y:18,zFt:0,actionsRemaining:3,attacksThisTurn:2,conditions:[]};
 const tiles=buildTileMap(enc.terrainTiles),geometry={...g,encounter:enc,tileMap:tiles,turnOwnerId:demon.id,defensiveWindows:false,outcomeWindows:false};
 const ground={encounter:enc,tileMap:tiles,strike:geometry};
 const start=initialCombatantSnapshot([demon]);
 const first=dispatchCombatAction(start,objectStrikeActivityRequest('wreck-barricade',demon.id,11,19),0,ground,{next:()=>.25});
 assert.ok(first.route.route==='resolver'&&first.route.result.status==='completed',JSON.stringify(first.route));
 assert.equal(first.snapshot.state[0].actionsRemaining,2);
 assert.equal(first.snapshot.state[0].attacksThisTurn,2);
 const damaged=projectBattlefieldTiles(enc,first.snapshot.receipts,first.snapshot.state);
 assert.equal(damaged.get('11,19')?.durableObject?.hp,9);
 assert.equal(damaged.get('12,19')?.durableObject?.hp,20);
 const second=dispatchCombatAction(first.snapshot,objectStrikeActivityRequest('wreck-barricade-2',demon.id,11,19),first.snapshot.revision,ground,{next:()=>.999});
 assert.ok(second.route.route==='resolver'&&second.route.result.status==='completed',JSON.stringify(second.route));
 const destroyed=projectBattlefieldTiles(enc,second.snapshot.receipts,second.snapshot.state);
 assert.equal(destroyed.get('11,19')?.terrain,'open');
 assert.equal(destroyed.get('11,19')?.durableObject,undefined);
 const repeat=dispatchCombatAction(second.snapshot,objectStrikeActivityRequest('wreck-barricade-3',demon.id,11,19),second.snapshot.revision,ground,{next:()=>{throw Error('Destroyed object rolled');}});
 assert.equal(repeat.snapshot.revision,second.snapshot.revision);
 console.log('Actual Wreck resolver: persistent barricade durability, destruction, and replay passed.');
}

import {isDniMonsterAbility} from '../src/lib/monsterSpells';
import {enemyAbilityIssue} from '../src/lib/rules/combat/enemyAbilityLimits';
import {defenseActor} from './monster-rules.traits-defenses-and-source-facts.cases';
{
 const mitflit=defenseActor('Mitflit');
 const i=mitflit.abilities!.findIndex(a=>a.name==='Speak with Animals (Arthropods Only, At Will)');
 const a=mitflit.abilities![i];
 assert.ok(a);
 assert.ok(isDniMonsterAbility(mitflit.monsterSaveRoot!.parentId,a));
 assert.equal(enemyAbilityIssue(mitflit,a,i,'test',1),'DNI: excluded from gameplay');
 assert.deepEqual(abilityGreenlightIssues(mitflit,a,enc),['DNI: excluded from gameplay; no replacement required']);
 assert.equal(isDniMonsterAbility(mitflit.monsterSaveRoot!.parentId,{...a,publishedSpellSourceId:'spells:unrelated'}),false);
 assert.equal(isDniMonsterAbility('npc:unrelated',a),false);
 const cantrip=mitflit.abilities!.find(a=>a.name==='Prestidigitation')!;
 assert.ok(cantrip&&isDniMonsterAbility(mitflit.monsterSaveRoot!.parentId,cantrip));
 assert.equal(isDniMonsterAbility(mitflit.monsterSaveRoot!.parentId,mitflit.abilities!.find(a=>a.name==='Bane')!),false);
}
