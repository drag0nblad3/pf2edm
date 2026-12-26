import assert from 'node:assert/strict';
import type {CharacterSheet,CombatEncounterData,Combatant} from '../src/types/pf2e';
import {auditClassFeatSlots} from '../src/lib/classFeatSlots';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {auditDraftArchetypes} from '../src/lib/characterBuilderDefaults';
import {acquireAdvancementFeat,advancementFeatCandidates,advancementFeatSlots} from '../src/lib/advancementFeatChoices';
import {openPalatineCantrips,palatineCantripOptions} from '../src/lib/palatineDetective';
import {PALATINE_DEDICATION} from '../src/lib/palatineDetectiveSource';
import {esotericSpellOptions} from '../src/lib/archetypeDomainInnateFollowups';
import {initializeCombatants} from '../src/lib/rules/combat/encounterInitialization';
import {getEnemyKnowledge} from '../src/lib/rules/combat/enemyDeduction';
import {resolveEffectSave} from '../src/lib/rules/combat/statistics';
import {buildCastOptions} from '../src/lib/spellcasting';
import {dispatchCombatAction,initialCombatantSnapshot,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {combatPromptDecision,pendingCombatPrompt} from '../src/lib/rules/integration/combatPrompt';
import {authoredMonsterSaveId,publishedMonsterSaveCandidates,routePublishedMonsterSave} from '../src/lib/rules/integration/publishedMonsterSaveAbilities';
import {promptedReactionNote} from '../src/lib/rules/integration/promptedReactions';

const PALATINE='Palatine Detective Dedication';
const draft=(level:number,feats:string[]=[],more={})=>({...createRecommendedDraft('Investigator',level),name:'Ada',subclassName:'Palatine Detective',
 palatineCantrips:{divine:'Divine Lance',occult:'Daze'},selectedFeats:feats,...more});
const other=(level:number,feats:string[])=>({...createRecommendedDraft('Investigator',level),selectedFeats:feats});

// 1st level: Occultism or Religion, Quick Identification and two cantrips cast with Intelligence.
{
 const pc=buildCharacterSheetFromDraft(draft(1));
 assert.equal(pc.skills.occultism.profRank,2);
 const devout=buildCharacterSheetFromDraft(draft(1,[],{investigatorMethodologySkill:'religion'}));
 assert.deepEqual([devout.skills.religion.profRank,devout.skills.occultism.profRank],[2,0]);
 assert.ok(pc.feats.some(f=>f.name==='Quick Identification'&&f.slot==='Subclass grant'));
 assert.equal(pc.feats.find(f=>f.name==='Palatine Detective')?.publishedFeatSourceId,'class-features:ppGGpc3Iv2NpAhys');
 for(const tradition of ['divine','occult'] as const){
  const pool=pc.spellcasters.find(sc=>sc.tradition===tradition)!;
  assert.deepEqual([pool.castingType,pool.ability,pool.attackBonus,pool.spellDC],['innate','int',1+2+pc.attributes.int,13+pc.attributes.int]);
  assert.deepEqual(pool.spells.map(s=>s.name),[tradition==='divine'?'Divine Lance':'Daze']);
 }
 // Nothing is chosen for the player, and a cantrip from the wrong list does not count.
 assert.deepEqual(openPalatineCantrips('Investigator','Palatine Detective',undefined),['divine','occult']);
 assert.deepEqual(openPalatineCantrips('Investigator','Palatine Detective',{divine:'Telekinetic Projectile',occult:'Daze'}),['divine']);
 assert.deepEqual(openPalatineCantrips('Investigator','Empiricism',undefined),[]);
 assert.ok(palatineCantripOptions('divine').length>5);
 assert.equal(buildCharacterSheetFromDraft(draft(1,[],{palatineCantrips:undefined})).spellcasters.length,0);
}
// 2nd level: the class feat is the dedication, and only this class archetype can take it.
{
 assert.deepEqual(auditClassFeatSlots(draft(2,[PALATINE,'Known Weaknesses'].slice(1))).assigned.get(0)?.level,1);
 assert.deepEqual(auditClassFeatSlots(draft(2,[PALATINE,'Known Weaknesses'])).assigned.get(0)?.level,2);
 assert.equal(auditClassFeatSlots(draft(2,["Investigator's Stratagem",'Known Weaknesses',"Takedown Expert"])).assigned.size<=1,true);
 assert.deepEqual(auditDraftArchetypes(draft(2,[PALATINE])).blocked,[]);
 assert.match(auditDraftArchetypes(other(2,[PALATINE])).blocked[0].reasons.join(),/class archetype/);
 const climbing=(sheet:CharacterSheet)=>({...sheet,level:2}) as CharacterSheet;
 const slot=advancementFeatSlots('Investigator',2)!.findIndex(s=>s.kind==='class');
 const mine=climbing(buildCharacterSheetFromDraft(draft(1))),theirs=climbing(buildCharacterSheetFromDraft(other(1,[])));
 assert.deepEqual(advancementFeatCandidates(mine,slot).map(c=>c.feat.n),[PALATINE]);
 assert.ok(!advancementFeatCandidates(theirs,slot).some(c=>c.feat.n===PALATINE&&c.status==='eligible'));
 assert.ok(advancementFeatCandidates(theirs,slot).length>10);
 const got=acquireAdvancementFeat(mine,{slotIndex:slot,sourceId:PALATINE_DEDICATION});
 assert.ok(got.ok,JSON.stringify(got));
 assert.ok(got.ok&&got.character.feats.some(f=>f.name==='Mystic Aegis'));
}
// 4th level: Esoteric Spellcasting, built or gained, uses Intelligence beside the cantrips.
const l4=draft(4,[PALATINE,'Esoteric Spellcasting','Text Decoder'],{dedicationChoices:{'Esoteric Spellcasting':{option:'Occult: Fear'}}});
const sheet=buildCharacterSheetFromDraft(l4);
{
 const fear=sheet.spellcasters.find(sc=>sc.spells.some(s=>s.name==='Fear'))!;
 assert.deepEqual([fear.ability,fear.tradition,fear.spells[0].innateUsesPerDay],['int','occult',1]);
 assert.equal(sheet.spellcasters.length,3);
 assert.ok(sheet.feats.some(f=>f.name==='Mystic Aegis')&&sheet.feats.some(f=>f.name==='Text Decoder'));
 const open=buildCharacterSheetFromDraft({...l4,dedicationChoices:{}});
 assert.equal(open.feats.find(f=>f.name==='Esoteric Spellcasting')?.extra,undefined,'no spell is chosen for the player');
 assert.ok(esotericSpellOptions(open).includes('Divine: Bless'));
 const slot=advancementFeatSlots('Investigator',4)!.findIndex(s=>s.kind==='class');
 const before=buildCharacterSheetFromDraft(draft(3,[PALATINE],{ancestryName:'Kobold',heritageName:'Spellhorn Kobold',heritageMagic:{cantrip:'Electric Arc'}}));
 const got=acquireAdvancementFeat({...before,level:4,spellcasters:before.spellcasters.map(sc=>({...sc,attackBonus:sc.attackBonus+1,spellDC:sc.spellDC+1}))},{slotIndex:slot,sourceId:'feats:YtfmSKoUFjnqEH0T',extra:'Divine: Bless'});
 assert.ok(got.ok,JSON.stringify(got));
 assert.equal(got.ok&&got.character.spellcasters.find(sc=>sc.spells.some(s=>s.name==='Bless'))?.ability,'int');
 // A second time only from the other tradition.
 const again=got.ok?advancementFeatCandidates(got.character,advancementFeatSlots('Investigator',4,true)!.length-1,undefined,true).find(c=>c.feat.n==='Esoteric Spellcasting')?.parameterChoices?.options??[]:[];
 assert.ok(again.length>5&&again.every(o=>o.startsWith('Occult: ')));
}
// In combat: both cantrips can be cast, the charm helps against mental effects, and Mystic Aegis answers any damage.
{
 const blast={name:'Flashbang',actions:2,description:'Loud.',type:'aoe',areaShape:'burst',rangeFt:30,areaRadiusFt:10,saveType:'reflex',dc:40,damageFormula:'3d6',damageType:'force',
  saveOutcomes:{criticalSuccess:{damageMultiplier:0,conditions:[]},success:{damageMultiplier:.5,conditions:[]},failure:{damageMultiplier:1,conditions:[]},criticalFailure:{damageMultiplier:2,conditions:[]}}};
 const field={id:'field',title:'',subtitle:'',description:'',severity:'Low',xpReward:0,gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[{x:3,y:3}],ambientLight:'bright',
  enemies:[{id:'brute',name:'Brute',level:4,role:'Brute',maxHp:90,ac:12,perception:8,speedFt:25,saves:{fortitude:8,reflex:4,will:4},traits:['humanoid'],abilities:[blast],recallKnowledgeDC:15,recallKnowledgeSkills:['society'],
   weapons:[{id:'maul',name:'Maul',attackBonus:30,damageDice:2,damageDie:6,damageBonus:6,damageType:'bludgeoning',propertyRunes:[],isRanged:false,reachFt:5,reload:0,traits:[]}],tactics:'brute',spawnX:4,spawnY:3,spawnElevationFt:0,tokenColor:'#000'}]} as unknown as CombatEncounterData;
 const start=initializeCombatants([sheet],field,[]),ada={...start.find(c=>c.side==='pc')!,x:3,y:3,freeHands:1,heroPoints:0,reactionAvailable:true,currentHp:200,maxHp:200},raw=start.find(c=>c.side==='enemy')!;
 const brute={...raw,x:4,y:3,actionsRemaining:3,intel:{...getEnemyKnowledge(raw),identifiedByIds:[ada.id]}} as Combatant;
 assert.deepEqual(['Divine Lance','Daze'].map(n=>buildCastOptions(ada).find(o=>o.spell.name===n)?.spell.manualOnly),[false,false]);
 const will=(traits:string[],who:Combatant=ada)=>resolveEffectSave(who,'will',traits).total;
 assert.equal(will(['mental'])-will(['fire']),1);
 const plain={...ada,feats:ada.feats!.filter(f=>f.name!==PALATINE)};
 assert.equal(will(['mental'],plain)-will(['fire'],plain),0);

 const geo={encounter:field,tileMap:new Map(),strike:{encounter:field,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:brute.id,nowSeconds:1000,defensiveWindows:true,outcomeWindows:true}};
 const dice=(v:number)=>({next:()=>v}),of=(s:readonly Combatant[],id:string)=>s.find(c=>c.id===id)!;
 const strike=(who:Combatant,foe:Combatant,accept:boolean)=>{
  let run=dispatchCombatAction(initialCombatantSnapshot([who,foe]),strikeRequest('maul',foe.id,who.id,'maul'),0,geo,dice(.5)),offered='';
  while(run.snapshot.pending){
   const prompt=pendingCombatPrompt(run.snapshot)!,choice=prompt.choices.find(c=>c.label.startsWith('Mystic Aegis'));
   offered||=choice?.label??'';
   run=resumeCombatAction(run.snapshot,combatPromptDecision(prompt,accept?choice?.id??null:null),run.snapshot.revision,geo,dice(.5)) as typeof run;
  }
  return {offered,pc:of(run.snapshot.state,who.id)};
 };
 const boom=(who:Combatant,near:Combatant,accept:boolean)=>{
  const foe={...near,x:8},snapshot=initialCombatantSnapshot([who,foe]),request=[...publishedMonsterSaveCandidates(snapshot,foe.id,authoredMonsterSaveId('brute',0),geo.strike)][0];
  let run=routePublishedMonsterSave(snapshot,request,geo.strike,dice(.2)),offered='';
  for(;;){
   if(run.kind!=='native')throw Error(run.reason);
   const now=run.result.snapshot;
   if(!now.pending)return {offered,pc:of(now.state,who.id)};
   const prompt=pendingCombatPrompt(now)!,choice=prompt.choices.find(c=>c.label.startsWith('Mystic Aegis'));
   offered||=choice?.label??'';
   run=routePublishedMonsterSave(now,request,geo.strike,dice(.2),combatPromptDecision(prompt,accept?choice?.id??null:null));
  }
 };
 for(const harm of [strike,boom]){
  const hurt=harm(ada,brute,false),warded=harm(ada,brute,true);
  assert.match(hurt.offered,/Mystic Aegis \(resistance 4 to all of this damage\)/);
  assert.equal(warded.pc.currentHp-hurt.pc.currentHp,4,harm.name);
  assert.deepEqual([hurt.pc.reactionAvailable,warded.pc.reactionAvailable],[true,false]);
  assert.equal(harm(ada,{...brute,intel:raw.intel},true).offered,'','the creature must be identified');
  assert.equal(harm({...ada,freeHands:0},brute,true).offered,'','it needs a free hand');
  assert.equal(harm({...ada,reactionAvailable:false},brute,true).offered,'');
  assert.equal(harm(plain,brute,true).offered,'');
 }
 assert.match(promptedReactionNote({name:'Mystic Aegis'})!,/Recall Knowledge/);
}
console.log('Palatine Detective: class archetype, dedication, Esoteric Spellcasting and Mystic Aegis passed');
