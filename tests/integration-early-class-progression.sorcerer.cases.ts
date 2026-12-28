import assert from 'node:assert/strict';
import {createRecommendedDraft, buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initializeCombatants} from '../src/lib/combatEngine';
import {buildCastOptions} from '../src/lib/spellcasting';
import {SPELL_POOL_BY_TRADITION} from '../src/lib/pf2eBuilderData';
import { SORCERER_BLOODLINES, sorcererBloodline, sorcererGiftName, sorcererGiftChoiceLimit } from '../src/lib/rules/spellcasting/sorcererAcquisition';
import { hasArcaneEvolution, recordArcaneEvolutionLearned, arcaneEvolutionChoices, prepareArcaneEvolutionSpell, hasOccultEvolution, occultEvolutionChoices, selectOccultEvolutionSpell, clearOccultEvolutionSpell } from '../src/lib/rules/spellcasting/extraSlotCasting';
import { applyPf2eLevelUp } from '../src/lib/campaigns/characterAdvancement';
import { createSeoni } from '../src/data/characterBuilder/iconics/roster/seoni';
import { planCastExecution as planElementalToss } from '../src/lib/rules/integration/spellCastResources';
import {bloodMagicChoices,bloodMagicEligible,bloodRisingChoices,settleBloodMagicModifier,bloodMoveOptions} from '../src/lib/rules/integration/sorcererBloodMagic';
import {liveCompiledModifiers,tickLiveCompiledEffects} from '../src/lib/rules/integration/liveCompiledEffects';
import {initialCombatantSnapshot,resumeCombatAction,dispatchCombatAction,previewBasicAction,anointAllyRequest} from '../src/lib/rules/integration/basicCombatActions';
import {compiledEffectSpellRequest,compiledAllocatedSpellRequest,previewCompiledEffectSpell,executeCompiledEffectSpell} from '../src/lib/rules/integration/atomicSpellEffect';
import {withBloodMagic,withSpellshape} from '../src/lib/rules/integration/compiledSpellRequests';
import {TAP_INTO_BLOOD,tapIntoBloodStepFt,tapIntoBloodTradition} from '../src/lib/rules/integration/sorcererTapIntoBlood';
import {planSocialCheck} from '../src/lib/rules/integration/nativeSocialChecks';
import {BLEED_OUT,featSpellProgramRequest} from '../src/lib/rules/integration/featSpellProgram';
import {settleCounterspell,elaborateFlourishPenalty} from '../src/lib/rules/integration/counterspell';
import {getRecallSkillOptions,resolveOrganizedPlayRecallKnowledge,RECALL_QUESTIONS} from '../src/lib/rules/combat/recallKnowledge';
import { speedEncounter } from './integration-early-class-progression.ranks-speed-and-initiative.cases';

// Bloodline grants occupy a real repertoire entry, not an additional slot.
assert.equal(sorcererBloodline('Wizard','Imperial Bloodline'),undefined);
assert.equal(sorcererBloodline('Sorcerer','Elemental (Primal)'),undefined);
assert.equal(sorcererBloodline('Sorcerer','Imperial Bloodline')?.gifts[1],'Force Barrage');
for(const b of SORCERER_BLOODLINES) for(const level of [1,2,3]){
 const draft=createRecommendedDraft('Sorcerer',level);
 const pool=SPELL_POOL_BY_TRADITION[b.tradition];
 const sheet=buildCharacterSheetFromDraft({...draft,subclassName:b.label,selectedFeats:[],trainedSkills:[],
  selectedCantrips:[b.gifts[0],...pool.cantrips],selectedRank1Spells:[b.gifts[1],...pool.rank1],selectedRank2Spells:[b.gifts[2],...pool.rank2]});
 const sc=sheet.spellcasters[0];
 assert.equal(sc.tradition,b.tradition);
 assert.deepEqual(sc.slotsMax,level===1?{1:3}:level===2?{1:4}:{1:4,2:3});
 for(const skill of b.skills) assert.equal(sheet.skills[skill].profRank,2);
 for(const rank of [0,1,2]){
  const entries=sc.spells.filter(sp=>sp.rank===rank);
  if(rank>Math.ceil(level/2)){assert.equal(entries.length,0);continue;}
  const gift=sorcererGiftName(b,rank);
  // A DNI gift leaves its source rank empty; it neither grants a replacement
  // nor increases the ordinary elective choice limit.
  assert.equal(entries.length,sorcererGiftChoiceLimit(level,rank)+Number(!!gift));
  if(gift)assert.equal(entries.filter(sp=>sp.name.toLowerCase()===gift.toLowerCase()).length,1);
  else if(b.gifts[rank])assert.equal(entries.filter(sp=>sp.name.toLowerCase()===b.gifts[rank].toLowerCase()).length,0);
 }
 assert.equal(sheet.focusPointsMax,1);
 assert.equal(sheet.focusPointsCurrent,1);
 assert.equal(sheet.focusSpells.length,1);
 assert.equal(sheet.focusSpells[0].name.toLowerCase(),b.focus.toLowerCase());
 assert.equal(buildCastOptions(sheet).filter(o=>o.kind==='focus').length,1);
}
console.log('Sorcerer bloodline acquisition: explicit variants, grants, capacity and focus resources passed.');

// Signature choices are rank-specific, explicit, and tied to actual known spells.
const signatureDraft = {...createRecommendedDraft('Sorcerer',3),subclassName:'Imperial (Arcane)',selectedFeats:[],
 selectedRank1Spells:['Fear','Grease','Breathe Fire'],selectedRank2Spells:['Darkness','Acid Grip'],
 sorcererSignatureChoices:{1:'Force Barrage',2:'Darkness',3:'Fireball'}};
const signatureSheet = buildCharacterSheetFromDraft(signatureDraft);
assert.deepEqual(signatureSheet.spellcasters[0].signatureSpells,['Force Barrage','Darkness']);
const signatureOption = buildCastOptions(signatureSheet).find(o=>o.spell.name==='Force Barrage');
assert.deepEqual(signatureOption?.ranks.map(r=>r.rank),[1,2]);
assert.equal(signatureOption?.isSignature,true);
assert.deepEqual(buildCastOptions(signatureSheet).find(o=>o.spell.name==='Fear')?.ranks.map(r=>r.rank),[1]);
assert.equal(buildCharacterSheetFromDraft({...signatureDraft,level:2}).spellcasters[0].signatureSpells,undefined);
assert.deepEqual(buildCharacterSheetFromDraft({...signatureDraft,sorcererSignatureChoices:{1:'Darkness',2:'Fear'}}).spellcasters[0].signatureSpells,[]);
console.log('Sorcerer signature selection: rank, ownership, level gate, and higher-rank cast options passed.');

// Campaign advancement grants the bloodline spell rather than unrelated
// automatic repertoire choices; the player's elective choices stay pending.
const lowSorcerer=buildCharacterSheetFromDraft({...createRecommendedDraft('Sorcerer',1),subclassName:'Imperial (Arcane)',selectedFeats:[],selectedRank1Spells:['Fear','Grease']});
lowSorcerer.spellcasters[0].slotsUsed[1]=1;
const midSorcerer=applyPf2eLevelUp(lowSorcerer);
assert.equal(midSorcerer.level,2);
assert.equal(midSorcerer.spellcasters[0].slotsMax[1],4);
assert.equal(midSorcerer.spellcasters[0].slotsUsed[1],1);
assert.equal(midSorcerer.spellcasters[0].spells.filter(s=>s.rank===1).length,3);
const nextSorcerer=applyPf2eLevelUp(midSorcerer);
assert.equal(nextSorcerer.level,3);
assert.deepEqual(nextSorcerer.spellcasters[0].slotsMax,{1:4,2:3});
assert.equal(nextSorcerer.spellcasters[0].spells.filter(s=>s.rank===2).length,1);
assert.equal(nextSorcerer.spellcasters[0].spells.find(s=>s.rank===2)?.name,'Dispel Magic');
assert.ok(nextSorcerer.feats.some(f=>f.name==='Signature Spells'&&f.level===3));
assert.equal(nextSorcerer.spellcasters[0].slotsUsed[1],1);
assert.equal(nextSorcerer.focusSpells[0].rank,2);
const seoniSheet=createSeoni('2026-12-04T00:00:00Z');
assert.equal(seoniSheet.spellcasters[0].spells.filter(s=>s.rank===0).length,7);
assert.equal(seoniSheet.spellcasters[0].spells.filter(s=>s.rank===1).length,4);
const nextSeoni=applyPf2eLevelUp(seoniSheet);
assert.equal(nextSeoni.spellcasters[0].spells.filter(s=>s.rank===2).length,3);
assert.ok(nextSeoni.spellcasters[0].spells.some(s=>s.rank===2&&s.name==='Dispel Magic'));
console.log('Sorcerer progression: mandatory gift, retained expenditure, elective capacity and iconic repertoire passed.');

// Real cast options and resource planning for the six explicit elemental influences.
for(const [element,type] of [['Air','slashing'],['Earth','bludgeoning'],['Fire','fire'],['Metal','piercing'],['Water','bludgeoning'],['Wood','bludgeoning']]){
 for(const level of [1,3]){
  const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Sorcerer',level),subclassName:`Elemental — ${element} (Primal)`,selectedFeats:[]});
  const option=buildCastOptions(sheet).find(o=>o.kind==='focus')!;
  assert.equal(option.spell.name,'Elemental Toss');
  assert.equal(option.spell.actions,1);
  assert.equal(option.spell.damageType,type);
  assert.equal(option.spell.damageFormula,`${Math.ceil(level/2)}d8`);
  assert.equal(option.spell.isSpellAttack,true);
  assert.equal(option.spell.manualOnly,false);
  const plan=planElementalToss(sheet,{actorId:sheet.id,optionKey:option.key,rank:Math.ceil(level/2),actionCost:1});
  assert.ok(plan.ok);
  if(plan.ok){assert.equal(plan.resources.focusPointsCurrent,0);assert.equal(plan.resources.spellcasters,undefined);}
  assert.equal(planElementalToss({...sheet,focusPointsCurrent:0},{actorId:sheet.id,optionKey:option.key,rank:Math.ceil(level/2),actionCost:1}).ok,false);
  assert.equal(buildCastOptions({...sheet,subclass:'Elemental (Primal)'}).find(o=>o.kind==='focus')?.spell.manualOnly,true);
 }
}
console.log('Elemental Toss: six influences, rank scaling, resource debit and unknown influence passed.');

const bloodSheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Sorcerer',3),subclassName:'Aberrant (Occult)',selectedFeats:[]});
const bloodOrigin=initializeCombatants([bloodSheet],speedEncounter,[]).find(c=>c.side==='pc')!;
const bloodTarget={...bloodOrigin,id:'blood-magic-target',side:'enemy' as const,compiledEffects:undefined};
const bloodSpell=bloodOrigin.spellcasters![0].spells.find(s=>s.name==='Phantom Pain')!;
const bloodCast={spell:bloodSpell,castKind:'spontaneous' as const,casterIndex:0};
const bloodClock={encounterId:'blood-magic-encounter',turnOwnerId:bloodOrigin.id,applicationId:'blood-magic-cast-1'};
assert.equal(bloodMagicEligible(bloodOrigin,bloodCast),true);
assert.equal(bloodMagicEligible(bloodOrigin,{...bloodCast,castKind:'staff'}),false);
assert.equal(bloodMagicEligible(bloodOrigin,{...bloodCast,spell:{...bloodSpell,isCantrip:true}}),false);
assert.equal(bloodMagicChoices(bloodOrigin,bloodCast).length,2);
const settleBlood=(degree:'success'|'failure',id='aberrant-target',completed=true)=>settleBloodMagicModifier([bloodOrigin,bloodTarget],bloodOrigin.id,bloodTarget.id,bloodCast,id,{kind:'save',degree,completed},bloodClock);
assert.equal(liveCompiledModifiers(settleBlood('success')[1],'will').length,0);
assert.equal(liveCompiledModifiers(settleBlood('failure')[1],'will')[0]?.value,-1);
assert.equal(liveCompiledModifiers(settleBlood('failure','aberrant-target',false)[1],'will').length,0);
assert.equal(liveCompiledModifiers(settleBlood('success','aberrant-self')[0],'will')[0]?.value,2);
assert.equal(liveCompiledModifiers(settleBlood('failure','imperial-ac')[0],'ac').length,0);
export const affected=settleBlood('failure')[1];
assert.equal(liveCompiledModifiers(tickLiveCompiledEffects(affected,[bloodTarget.id],'start'),'will').length,1);
assert.equal(liveCompiledModifiers(tickLiveCompiledEffects(affected,[bloodOrigin.id],'start'),'will').length,0);
console.log('Blood Magic: authoritative spell kind, explicit choice, save outcome, disruption and origin expiry passed.');

// Blood magic on the native primitive spell route: chosen with the cast,
// settled from the spell's own outcome (Force Barrage has no check; Phantom
// Pain's Will save decides whether the target receives the penalty).
{
 const enemyOf=(o:typeof bloodOrigin,x:number)=>({...o,id:'blood-foe',name:'Foe',side:'enemy' as const,x,y:o.y,compiledEffects:undefined,currentHp:200,maxHp:200,saves:{fortitude:0,reflex:0,will:0},conditions:[],feats:[],spellcasters:[],traits:['humanoid']});
 const g={encounter:speedEncounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:''};
 const cast=(sheetName:string,spellName:string,choice:string,request:(sel:{actorId:string;optionKey:string;rank:number;actionCost:1|2|3},foeId:string)=>import('../src/lib/rules/core/contracts').ActionRequest,cost:1|2|3,natural=.025)=>{
  const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Sorcerer',1),subclassName:sheetName,selectedFeats:[]});
  const origin=initializeCombatants([sheet],speedEncounter,[]).find(c=>c.side==='pc')!;
  const foe=enemyOf(origin,origin.x+2);
  const option=buildCastOptions(origin).find(o=>o.kind==='spontaneous'&&o.spell.name===spellName&&o.defaultRank===1)!;
  assert.ok(option,spellName);
  const geometry={...g,turnOwnerId:origin.id};
  const snap=initialCombatantSnapshot([origin,foe]);
  const req=withBloodMagic(request({actorId:origin.id,optionKey:option.key,rank:1,actionCost:cost},foe.id),choice);
  const preview=previewCompiledEffectSpell(snap,req,geometry);
  assert.ok(preview.allowed,JSON.stringify(preview));
  const done=executeCompiledEffectSpell(snap,req,0,geometry,{next:()=>natural});
  assert.equal(done.status,'completed',JSON.stringify(done).slice(0,300));
  return {origin:done.snapshot.state.find(a=>a.id===origin.id)!,foe:done.snapshot.state.find(a=>a.id===foe.id)!,snap,req,geometry};
 };
 const barrage=cast('Imperial Bloodline','Force Barrage','imperial-ac',(sel,foe)=>compiledAllocatedSpellRequest('blood-barrage',sel,[foe]),1);
 assert.equal(liveCompiledModifiers(barrage.origin,'ac')[0]?.value,1,'Imperial blood magic: +1 AC on the caster');
 const pain=cast('Aberrant (Occult)','Phantom Pain','aberrant-target',(sel,foe)=>compiledEffectSpellRequest('blood-pain',sel,foe),2);
 assert.equal(liveCompiledModifiers(pain.foe,'will')[0]?.value,-1,'Aberrant blood magic on a failed save');
 const resisted=cast('Aberrant (Occult)','Phantom Pain','aberrant-target',(sel,foe)=>compiledEffectSpellRequest('blood-pain-save',sel,foe),2,.975);
 assert.equal(liveCompiledModifiers(resisted.foe,'will').length,0,'no target blood magic on a successful save');
 assert.equal(previewCompiledEffectSpell(barrage.snap,withBloodMagic(barrage.req,'draconic-self'),barrage.geometry).allowed,false,'another bloodline\'s choice is refused');
 console.log('Blood Magic on native primitive casts: no-check self effect, save-gated target effect, wrong-bloodline refusal.');
}

// Anoint Ally (PC2): a 1-action blood rune on an adjacent ally; a self blood
// magic effect can be forgone and granted to the anointed ally instead. Only
// one ally holds the rune at a time.
{
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Sorcerer',1),subclassName:'Imperial Bloodline',selectedFeats:[]});
 const base=initializeCombatants([sheet],speedEncounter,[]).find(c=>c.side==='pc')!;
 const anoint={id:'anoint-ally',name:'Anoint Ally',level:2,category:'Class'} as unknown as NonNullable<typeof base.feats>[number];
 const origin={...base,level:2,feats:[...(base.feats??[]),anoint]};
 const ally={...origin,id:'rune-ally',name:'Ally',x:origin.x+1,feats:[],spellcasters:[],focusSpells:[],compiledEffects:undefined};
 const far={...ally,id:'far-ally',x:origin.x+4};
 const foe={...ally,id:'blood-foe2',side:'enemy' as const,x:origin.x+2,y:origin.y+2,currentHp:200,maxHp:200};
 const strike={encounter:speedEncounter,tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:origin.id};
 const geometry={encounter:speedEncounter,tileMap:new Map(),strike};
 const snap=initialCombatantSnapshot([origin,ally,far,foe]);
 const allowed=(p:ReturnType<typeof previewBasicAction>)=>p.route==='resolver'&&p.result.allowed;
 assert.equal(allowed(previewBasicAction(snap,anointAllyRequest('anoint-far',origin.id,far.id),geometry)),false,'only an adjacent ally');
 assert.equal(allowed(previewBasicAction(snap,anointAllyRequest('anoint-foe',origin.id,foe.id),geometry)),false,'only an ally');
 const unowned=initialCombatantSnapshot([base,ally,far,foe]);
 assert.equal(allowed(previewBasicAction(unowned,anointAllyRequest('anoint-unowned',base.id,ally.id),geometry)),false,'requires the feat');
 const anointed=dispatchCombatAction(snap,anointAllyRequest('anoint',origin.id,ally.id),0,geometry,{next:()=>.5});
 assert.equal(anointed.snapshot.receipts.at(-1)?.status,'completed',JSON.stringify(anointed.route).slice(0,300));
 const rune=anointed.snapshot.state.find(c=>c.id===ally.id)!.conditions.find(c=>c.name==='Anointed');
 assert.equal(rune?.sourceId,origin.id);
 assert.equal(anointed.snapshot.state.find(c=>c.id===origin.id)!.actionsRemaining,origin.actionsRemaining-1);
 const option=buildCastOptions(origin).find(o=>o.kind==='spontaneous'&&o.spell.name==='Force Barrage'&&o.defaultRank===1)!;
 const choices=bloodMagicChoices(origin,{spell:option.spell,castKind:'spontaneous',casterIndex:option.casterIndex});
 assert.ok(choices.some(c=>c.id==='imperial-ac@anointed'&&c.recipient==='anointed'));
 assert.equal(bloodMagicChoices(base,{spell:option.spell,castKind:'spontaneous',casterIndex:option.casterIndex}).some(c=>c.recipient==='anointed'),false);
 const req=withBloodMagic(compiledAllocatedSpellRequest('anointed-barrage',{actorId:origin.id,optionKey:option.key,rank:1,actionCost:1},[foe.id]),'imperial-ac@anointed');
 const cast=executeCompiledEffectSpell(anointed.snapshot,req,anointed.snapshot.revision,{...strike},{next:()=>.5});
 assert.equal(cast.status,'completed',JSON.stringify(cast).slice(0,300));
 assert.equal(liveCompiledModifiers(cast.snapshot.state.find(c=>c.id===ally.id)!,'ac')[0]?.value,1,'anointed ally gains the self effect');
 assert.equal(liveCompiledModifiers(cast.snapshot.state.find(c=>c.id===origin.id)!,'ac').length,0,'the caster forgoes it');
 const relocated=initialCombatantSnapshot(anointed.snapshot.state.map(c=>c.id===far.id?{...c,x:origin.x,y:origin.y+1}:c));
 const second=dispatchCombatAction(relocated,anointAllyRequest('anoint-2b',origin.id,far.id),0,geometry,{next:()=>.5});
 assert.equal(second.snapshot.receipts.at(-1)?.status,'completed');
 assert.equal(second.snapshot.state.find(c=>c.id===ally.id)!.conditions.some(c=>c.name==='Anointed'),false,'previous rune ends');
 assert.ok(second.snapshot.state.find(c=>c.id===far.id)!.conditions.some(c=>c.name==='Anointed'));
 console.log('Anoint Ally: adjacent ally rune, blood magic forgone to the ally, one rune at a time.');
}

// Propelling Sorcery (PC2): blood magic as a free Step to a chosen square, or
// the target moved 5 feet in a chosen direction (an enemy only when the spell
// overcomes it, like every hostile blood magic target effect).
{
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Sorcerer',1),subclassName:'Aberrant (Occult)',selectedFeats:[]});
 const base=initializeCombatants([sheet],speedEncounter,[]).find(c=>c.side==='pc')!;
 const feat={id:'propelling-sorcery',name:'Propelling Sorcery',level:2,category:'Class'} as unknown as NonNullable<typeof base.feats>[number];
 const origin={...base,x:3,y:3,level:2,feats:[...(base.feats??[]),feat]};
 const foe={...origin,id:'propel-foe',name:'Foe',side:'enemy' as const,x:5,y:3,feats:[],spellcasters:[],focusSpells:[],compiledEffects:undefined,currentHp:200,maxHp:200,saves:{fortitude:0,reflex:0,will:0},conditions:[],traits:['humanoid']};
 const strike={encounter:{...speedEncounter,gridWidth:12,gridHeight:12},tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:origin.id};
 const option=buildCastOptions(origin).find(o=>o.kind==='spontaneous'&&o.spell.name==='Phantom Pain'&&o.defaultRank===1)!;
 assert.ok(option,'Phantom Pain');
 const ids=bloodMagicChoices(origin,{spell:option.spell,castKind:'spontaneous',casterIndex:option.casterIndex}).map(c=>c.id);
 assert.ok(ids.includes('propelling-step')&&ids.includes('propelling-move'));
 const snap=initialCombatantSnapshot([origin,foe]);
 const sel={actorId:origin.id,optionKey:option.key,rank:1,actionCost:2 as const};
 const step=withBloodMagic(compiledEffectSpellRequest('propel-step',sel,foe.id),'propelling-step',{x:2,y:3});
 assert.equal(previewCompiledEffectSpell(snap,withBloodMagic(compiledEffectSpellRequest('propel-none',sel,foe.id),'propelling-step'),strike).allowed,false,'a destination is required');
 assert.equal(previewCompiledEffectSpell(snap,withBloodMagic(compiledEffectSpellRequest('propel-far',sel,foe.id),'propelling-step',{x:0,y:3}),strike).allowed,false,'only an adjacent Step');
 const stepped=executeCompiledEffectSpell(snap,step,0,strike,{next:()=>.975});
 assert.equal(stepped.status,'completed',JSON.stringify(stepped).slice(0,300));
 const after=stepped.snapshot.state.find(c=>c.id===origin.id)!;
 assert.deepEqual([after.x,after.y],[2,3],'free Step');
 assert.equal(after.actionsRemaining,origin.actionsRemaining-2,'the Step costs no action');
 const push=(natural:number)=>executeCompiledEffectSpell(snap,withBloodMagic(compiledEffectSpellRequest('propel-move',sel,foe.id),'propelling-move',{vector:[1,0]}),0,strike,{next:()=>natural}).snapshot.state.find(c=>c.id===foe.id)!;
 assert.deepEqual([push(.025).x,push(.025).y],[6,3],'failed save: moved 5 feet east');
 assert.deepEqual([push(.975).x,push(.975).y],[5,3],'successful save: not moved');
 const moveOptions=bloodMoveOptions(snap.state,origin.id,{id:'propelling-move',label:'',recipient:'target',selectors:[],value:0,movement:'move-target'},strike);
 assert.equal(moveOptions.length,8,'the player picks one of eight directions');
 assert.ok(bloodMoveOptions(snap.state,origin.id,{id:'propelling-step',label:'',recipient:'self',selectors:[],value:0,movement:'step'},strike).length>1,'the player picks the Step square');
 console.log('Propelling Sorcery: free chosen Step, save-gated 5-foot target move, player-chosen board options.');
}

// Tap into Blood (PC2): needs a live blood magic effect on the sorcerer.
// Occult Steps up to 10 feet; primal Demoralizes with Nature.
{
 const make=(subclassName:string)=>{
  const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Sorcerer',1),subclassName,selectedFeats:[]});
  const base=initializeCombatants([sheet],speedEncounter,[]).find(c=>c.side==='pc')!;
  const feat={id:'tap-into-blood',name:'Tap into Blood',level:1,category:'Class'} as unknown as NonNullable<typeof base.feats>[number];
  return {...base,x:3,y:3,feats:[...(base.feats??[]),feat]};
 };
 const blooded=<T extends {id:string}>(c:T)=>({...c,compiledEffects:{groups:[{id:'blood',ownerId:c.id,sourceId:'sorcerer:blood-magic:'+c.id,duration:{kind:'origin-start-or-elapsed',rounds:1,seconds:6},members:[]}],modifiers:[],conditions:[]}} as unknown as T);
 const occult=make('Aberrant (Occult)');
 const foe={...occult,id:'tap-foe',name:'Foe',side:'enemy' as const,x:8,y:8,feats:[],spellcasters:[],focusSpells:[],compiledEffects:undefined,languages:['Common'],traits:['humanoid']};
 const strike={encounter:{...speedEncounter,gridWidth:12,gridHeight:12},tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:occult.id};
 const geometry={encounter:strike.encounter,tileMap:new Map(),strike};
 const tap=(id:string,actorId:string)=>({id,actorId,actionId:TAP_INTO_BLOOD,targetIds:[],choices:{x:5,y:3}});
 assert.equal(tapIntoBloodStepFt(occult),undefined,'no blood magic effect, no Tap into Blood');
 const idle=initialCombatantSnapshot([occult,foe]);
 const refused=previewBasicAction(idle,tap('tap-idle',occult.id),geometry);
 assert.ok(refused.route!=='resolver'||!refused.result.allowed);
 const ready=initialCombatantSnapshot([blooded(occult),foe]);
 assert.equal(tapIntoBloodStepFt(ready.state[0]),10);
 const moved=dispatchCombatAction(ready,tap('tap-step',occult.id),0,geometry,{next:()=>.5});
 assert.equal(moved.snapshot.receipts.at(-1)?.status,'completed',JSON.stringify(moved.snapshot.receipts.at(-1)).slice(-1500));
 assert.deepEqual([moved.snapshot.state[0].x,moved.snapshot.state[0].y],[5,3],'occult: Step 10 feet');
 assert.equal(moved.snapshot.state[0].actionsRemaining,occult.actionsRemaining-1);
 const primal=blooded(make('Fey (Primal)'));
 assert.equal(tapIntoBloodTradition(primal),'primal');
 assert.equal(tapIntoBloodStepFt(primal),undefined,'primal has no Step option');
 const near={...foe,x:4,y:3};
 const plan=planSocialCheck([primal,near],primal,near,'demoralize',{tapIntoBlood:true},{...strike,turnOwnerId:primal.id});
 assert.equal(plan?.skill,'nature','primal: Demoralize using Nature');
 assert.equal(planSocialCheck([occult,near],blooded(occult),near,'demoralize',{tapIntoBlood:true},strike),undefined,'only the primal option');
 console.log('Tap into Blood: blood magic requirement, occult 10-foot Step, primal Nature Demoralize.');
}

// Bleed Out (PC2): a feat action on a declarative primitive program. Right
// after a non-cantrip spell that granted the sorcerer blood magic, a ranged
// spell attack within 60 feet deals persistent bleed equal to that spell's rank.
{
 const sheet=buildCharacterSheetFromDraft({...createRecommendedDraft('Sorcerer',1),subclassName:'Imperial Bloodline',selectedFeats:[]});
 const base=initializeCombatants([sheet],speedEncounter,[]).find(c=>c.side==='pc')!;
 const feat={id:'bleed-out',name:'Bleed Out',level:2,category:'Class'} as unknown as NonNullable<typeof base.feats>[number];
 const origin={...base,x:3,y:3,level:2,heroPoints:0,feats:[...(base.feats??[]),feat]};
 const foe={...origin,id:'bleed-foe',name:'Foe',side:'enemy' as const,x:6,y:3,feats:[],spellcasters:[],focusSpells:[],compiledEffects:undefined,currentHp:200,maxHp:200,ac:10,conditions:[],traits:['humanoid']};
 const strike={encounter:{...speedEncounter,gridWidth:12,gridHeight:12},tileMap:new Map(),lightSources:[],darknessZones:[],round:1,turnOwnerId:origin.id};
 const geometry={encounter:strike.encounter,tileMap:new Map(),strike};
 const option=buildCastOptions(origin).find(o=>o.kind==='spontaneous'&&o.spell.name==='Force Barrage'&&o.defaultRank===1)!;
 const snap=initialCombatantSnapshot([origin,foe]);
 const bleed=(id:string)=>featSpellProgramRequest(id,origin.id,BLEED_OUT,foe.id);
 const open=(p:ReturnType<typeof previewBasicAction>)=>p.route==='resolver'&&p.result.allowed;
 assert.equal(open(previewBasicAction(snap,bleed('bleed-early'),geometry)),false,'needs a blood magic cast first');
 const cast=(choice:string)=>executeCompiledEffectSpell(snap,withBloodMagic(compiledAllocatedSpellRequest('bleed-cast',{actorId:origin.id,optionKey:option.key,rank:1,actionCost:1},[foe.id]),choice),0,strike,{next:()=>.5});
 const barrage=cast('imperial-ac');
 assert.equal(barrage.status,'completed');
 const caster=barrage.snapshot.state.find(c=>c.id===origin.id)!;
 {const {damageTypes,...recent}=caster.mostRecentAction as {damageTypes?:string[]};
  assert.deepEqual(recent,{kind:'spell-cast',spellRank:1,casterIndex:option.casterIndex,cantrip:false,grantedSelfBloodMagic:true});
  assert.ok(damageTypes===undefined||Array.isArray(damageTypes),'the cast records its damage types');}
 const hp=barrage.snapshot.state.find(c=>c.id===foe.id)!.currentHp;
 const hit=dispatchCombatAction(barrage.snapshot,bleed('bleed-hit'),barrage.snapshot.revision,geometry,{next:()=>.6});
 assert.equal(hit.snapshot.receipts.at(-1)?.request.id,'bleed-hit',JSON.stringify(hit.route).slice(0,900));
 const bled=hit.snapshot.state.find(c=>c.id===foe.id)!;
 const rune=bled.conditions.find(c=>c.name==='Persistent Damage'&&c.damageType==='bleed');
 assert.equal(rune?.damageFormula,'2','critical hit against AC 10: doubled rank-1 bleed');
 const hard=initialCombatantSnapshot(barrage.snapshot.state.map(c=>c.id===foe.id?{...c,ac:13+(origin.spellcasters?.[option.casterIndex]?.attackBonus??0)}:c));
 const plain=dispatchCombatAction(hard,bleed('bleed-plain'),0,geometry,{next:()=>.6}).snapshot.state.find(c=>c.id===foe.id)!;
 assert.equal(plain.conditions.find(c=>c.damageType==='bleed')?.damageFormula,'1','ordinary hit: bleed equal to the spell rank');
 assert.equal(bled.currentHp,hp,'Bleed Out deals only persistent damage');
 const after=hit.snapshot.state.find(c=>c.id===origin.id)!;
 assert.equal(after.actionsRemaining,caster.actionsRemaining-1,JSON.stringify(hit.snapshot.receipts.at(-1)?.changes.map(c=>c.type)));
 assert.equal(after.mostRecentAction,undefined,'Bleed Out is now the most recent action');
 assert.equal(open(previewBasicAction(hit.snapshot,bleed('bleed-again'),geometry)),false,'not twice');
 const miss=dispatchCombatAction(barrage.snapshot,bleed('bleed-miss'),barrage.snapshot.revision,geometry,{next:()=>.01});
 assert.equal(miss.snapshot.state.find(c=>c.id===foe.id)!.conditions.some(c=>c.name==='Persistent Damage'),false,'a miss deals nothing');
 const forgone=executeCompiledEffectSpell(snap,withBloodMagic(compiledAllocatedSpellRequest('bleed-cast-2',{actorId:origin.id,optionKey:option.key,rank:1,actionCost:1},[foe.id]),'imperial-ac'),0,strike,{next:()=>.5});
 const stepped=dispatchCombatAction(forgone.snapshot,{id:'bleed-step',actorId:origin.id,actionId:'basic:step',targetIds:[],choices:{x:2,y:3}},forgone.snapshot.revision,geometry,{next:()=>.5});
 assert.equal(stepped.snapshot.state.find(c=>c.id===origin.id)!.mostRecentAction,undefined,'another action in between ends the window');
 const heroic=initialCombatantSnapshot(barrage.snapshot.state.map(c=>c.id===origin.id?{...c,heroPoints:1}:c));
 const asked=dispatchCombatAction(heroic,bleed('bleed-hero'),0,geometry,{next:()=>.01});
 assert.equal(asked.route.route==='resolver'&&asked.route.result.status,'pending','a missed spell attack offers the Hero Point reroll');
 const pending=asked.snapshot.pending!;
 const rerolled=resumeCombatAction(asked.snapshot,{id:'bleed-hero:d',transactionId:'bleed-hero',windowId:pending.windowId,choiceId:pending.choices[0].id},asked.snapshot.revision,geometry,{next:()=>.6});
 assert.equal(rerolled.snapshot.receipts.at(-1)?.status,'completed',JSON.stringify(rerolled.route).slice(0,400));
 assert.ok(rerolled.snapshot.state.find(c=>c.id===foe.id)!.conditions.some(c=>c.damageType==='bleed'),'the reroll hits');
 console.log('Bleed Out: feat primitive program, most recent action record, spell attack and persistent bleed by spell rank.');
}

// Aesir & Undead Blood Magic (Battlecry! & PC2): Reflex bonus, temporary HP,
// damage per rank, Blood Rising filtering, and Ancestral Blood Magic (L1).
{
  const mkFeat = (id: string, name: string, level: number, category: 'Class' | 'Ancestry', publishedFeatSourceId?: string) =>
    ({ id, name, level, category, summary: '', ruleStatus: 'automated' as const, ...(publishedFeatSourceId ? { publishedFeatSourceId } : {}) });
  const aesirSheet = buildCharacterSheetFromDraft({ ...createRecommendedDraft('Sorcerer', 3), subclassName: 'Aesir (Divine)', selectedFeats: [] });
  const aesir = initializeCombatants([aesirSheet], speedEncounter, []).find(c => c.side === 'pc')!;
  const foe = { ...aesir, id: 'aesir-foe', name: 'Foe', side: 'enemy' as const, x: aesir.x + 2, currentHp: 50, maxHp: 50, tempHp: 0, compiledEffects: undefined, feats: [], spellcasters: [], focusSpells: [] };
  const giftSpell = aesir.spellcasters![0].spells.find(s => s.name === 'Spiritual Armament')!;
  const aesirCast = { spell: giftSpell, castKind: 'spontaneous' as const, casterIndex: 0 };
  const clock = { encounterId: 'aesir-bm', turnOwnerId: aesir.id, applicationId: 'aesir-bm-1' };
  const aesirChoices = bloodMagicChoices(aesir, aesirCast);
  assert.deepEqual(aesirChoices.map(c => c.id), ['aesir-self', 'aesir-target']);
  const reflexed = settleBloodMagicModifier([aesir, foe], aesir.id, foe.id, aesirCast, 'aesir-self', { kind: 'no-check', completed: true }, clock);
  assert.equal(liveCompiledModifiers(reflexed[0], 'reflex')[0]?.value, 2, 'Aesir self blood magic: +2 status Reflex');
  const zapped = settleBloodMagicModifier([aesir, foe], aesir.id, foe.id, aesirCast, 'aesir-target', { kind: 'save', degree: 'failure', completed: true }, clock);
  assert.equal(zapped[1].currentHp, 48, 'Aesir target blood magic: 1 electricity damage per spell rank (rank 2)');
  const resisted = settleBloodMagicModifier([aesir, foe], aesir.id, foe.id, aesirCast, 'aesir-target', { kind: 'save', degree: 'success', completed: true }, clock);
  assert.equal(resisted[1].currentHp, 50, 'Aesir target blood magic: no damage on successful save');
  const risingAesir = { ...aesir, feats: [...(aesir.feats ?? []), mkFeat('blood-rising', 'Blood Rising', 1, 'Class')] };
  assert.deepEqual(bloodRisingChoices(risingAesir, 'divine').map(c => c.id), ['aesir-self'], 'Blood Rising filters to numeric modifier choices');

  const undeadSheet = buildCharacterSheetFromDraft({ ...createRecommendedDraft('Sorcerer', 3), subclassName: 'Undead (Divine)', selectedFeats: [] });
  const undead = initializeCombatants([undeadSheet], speedEncounter, []).find(c => c.side === 'pc')!;
  const harm = undead.spellcasters![0].spells.find(s => s.name === 'Harm')!;
  const undeadCast = { spell: { ...harm, rank: 2 }, castKind: 'spontaneous' as const, casterIndex: 0 };
  const undeadClock = { encounterId: 'undead-bm', turnOwnerId: undead.id, applicationId: 'undead-bm-1' };
  const temped = settleBloodMagicModifier([undead, foe], undead.id, foe.id, undeadCast, 'undead-self', { kind: 'no-check', completed: true }, undeadClock);
  assert.equal(temped[0].tempHp, 2, 'Undead self blood magic: temp HP equal to spell rank');
  assert.deepEqual(temped[0].temporaryHpTurnDuration, { kind: 'turns', actorId: undead.id, boundary: 'start', remaining: 1 }, 'Undead temp HP expires at start of next turn');
  const voided = settleBloodMagicModifier([undead, foe], undead.id, foe.id, undeadCast, 'undead-target', { kind: 'save', degree: 'failure', completed: true }, undeadClock);
  assert.equal(voided[1].currentHp, 48, 'Undead target blood magic: 1 void damage per spell rank');

  // Ancestral Blood Magic: non-cantrip innate spell from owned ancestry feat triggers blood magic.
  const innateSpell = { ...harm, id: 'innate-harm', name: 'Harm', rank: 1, isInnate: true, isCantrip: false, isFocus: false };
  const innatePool = { ...undead.spellcasters![0], name: 'Fey Influence (Innate)', castingType: 'innate' as const, castingSource: 'innate' as const, spells: [innateSpell] };
  const ancestralFeat = mkFeat('anc-fey', 'Fey Influence', 1, 'Ancestry');
  const abmFeat = mkFeat('abm', 'Ancestral Blood Magic', 1, 'Class', 'feats:avCmIwmwJH7d7gri');
  const withInnate = { ...undead, spellcasters: [...undead.spellcasters!, innatePool], feats: [...(undead.feats ?? []), ancestralFeat] };
  assert.equal(bloodMagicEligible(withInnate, { spell: innateSpell, castKind: 'innate', casterIndex: 1 }), false, 'without Ancestral Blood Magic, innate spell does not trigger blood magic');
  const withAbm = { ...withInnate, feats: [...withInnate.feats!, abmFeat] };
  assert.equal(bloodMagicEligible(withAbm, { spell: innateSpell, castKind: 'innate', casterIndex: 1 }), true, 'with Ancestral Blood Magic, non-cantrip ancestry innate spell triggers blood magic');
  assert.equal(bloodMagicEligible(withAbm, { spell: { ...innateSpell, isCantrip: true, rank: 0 }, castKind: 'innate', casterIndex: 1 }), false, 'cantrip innate spell never triggers Ancestral Blood Magic');
  console.log('Aesir & Undead blood magic + Ancestral Blood Magic passed.');
}

// Split Shot (L4, PC2) & Elaborate Flourish (L4, APG)
{
  const mkFeat = (id: string, name: string, level: number, publishedFeatSourceId?: string) =>
    ({ id, name, level, category: 'Class' as const, summary: '', ruleStatus: 'automated' as const, ...(publishedFeatSourceId ? { publishedFeatSourceId } : {}) });
  const sheet = buildCharacterSheetFromDraft({ ...createRecommendedDraft('Sorcerer', 4), subclassName: 'Imperial (Arcane)', selectedFeats: [], selectedCantrips: ['Detect Magic', 'Phase Bolt', 'Electric Arc', 'Shield', 'Light'] });
  const base = initializeCombatants([sheet], speedEncounter, []).find(c => c.side === 'pc')!;
  const splitFeat = mkFeat('split-shot', 'Split Shot', 4, 'feats:DS0XlHfi3ztb3ET7');
  const flourishFeat = mkFeat('elaborate-flourish', 'Elaborate Flourish', 4, 'feats:pCVegyXxNibF4ulp');
  const origin = { ...base, x: 2, y: 3, heroPoints: 0, feats: [...(base.feats ?? []), splitFeat, flourishFeat] };
  const foe1 = { ...origin, id: 'split-foe-1', name: 'Foe 1', side: 'enemy' as const, x: 5, y: 3, ac: 25, currentHp: 100, maxHp: 100, feats: [], spellcasters: [], focusSpells: [], compiledEffects: undefined, traits: ['humanoid'] };
  const foe2 = { ...foe1, id: 'split-foe-2', name: 'Foe 2', x: 5, y: 4, ac: 10 };
  const farFoe = { ...foe1, id: 'split-foe-far', name: 'Far Foe', x: 20, y: 3, ac: 10 };
  const strike = { encounter: { ...speedEncounter, gridWidth: 25, gridHeight: 12 }, tileMap: new Map(), lightSources: [], darknessZones: [], round: 1, turnOwnerId: origin.id };
  const bolt = buildCastOptions(origin).find(o => o.spell.name === 'Phase Bolt')!;
  assert.ok(bolt, 'Phase Bolt option');
  const snap = initialCombatantSnapshot([origin, foe1, foe2, farFoe]);
  const sel = { actorId: origin.id, optionKey: bolt.key, rank: 0, actionCost: 2 as const };
  assert.equal(previewCompiledEffectSpell(snap, withSpellshape(compiledEffectSpellRequest('split-same', sel, foe1.id), `split-shot:${foe1.id}`), strike).allowed, false, 'Split Shot refuses same target');
  assert.equal(previewCompiledEffectSpell(snap, withSpellshape(compiledEffectSpellRequest('split-far', sel, foe1.id), `split-shot:${farFoe.id}`), strike).allowed, false, 'Split Shot refuses out-of-range second target');
  const req = withSpellshape(compiledEffectSpellRequest('split-ok', sel, foe1.id), `split-shot:${foe2.id}`);
  const preview = previewCompiledEffectSpell(snap, req, strike);
  assert.ok(preview.allowed, JSON.stringify(preview));
  const done = executeCompiledEffectSpell(snap, req, 0, strike, { next: () => 0.45 });
  assert.equal(done.status, 'completed', JSON.stringify(done).slice(0, 300));
  const afterCaster = done.snapshot.state.find(c => c.id === origin.id)!;
  const afterFoe1 = done.snapshot.state.find(c => c.id === foe1.id)!;
  const afterFoe2 = done.snapshot.state.find(c => c.id === foe2.id)!;
  assert.equal(afterCaster.actionsRemaining, 0, 'Split Shot + 2-action spell spends 3 actions');
  assert.equal(afterCaster.attacksThisTurn, 1, 'Split Shot counts as one attack for MAP');
  assert.equal(afterFoe1.currentHp, 100, 'Primary foe (AC 25) missed by mid roll');
  assert.ok(afterFoe2.currentHp < 100, 'Second foe (AC 10) hit by same roll for half initial damage');

  assert.equal(elaborateFlourishPenalty(true), -2);
  assert.equal(elaborateFlourishPenalty(false), 0);
  const counterSheet = buildCharacterSheetFromDraft({ ...createRecommendedDraft('Sorcerer', 4), subclassName: 'Imperial (Arcane)', selectedFeats: [], selectedRank1Spells: ['Fear', 'Grease', 'Breathe Fire'] });
  const reactorBase = initializeCombatants([counterSheet], speedEncounter, []).find(c => c.side === 'pc')!;
  const reactor = { ...reactorBase, id: 'counter-sorc', feats: [...(reactorBase.feats ?? []), mkFeat('cs', 'Counterspell (Spontaneous)', 1)] };
  const fbOpt = buildCastOptions(reactor).find(o => o.kind === 'spontaneous' && o.spell.name === 'Force Barrage')!;
  const plainCounter = settleCounterspell([reactor], { reactorId: reactor.id, optionKey: fbOpt.key, rank: 1 }, { name: 'Force Barrage', rank: 1 }, 20, () => 10, false);
  const flourishCounter = settleCounterspell([reactor], { reactorId: reactor.id, optionKey: fbOpt.key, rank: 1 }, { name: 'Force Barrage', rank: 1 }, 20, () => 10, true);
  assert.equal(flourishCounter.outcome.total, plainCounter.outcome.total - 2, 'Elaborate Flourish applies -2 circumstance penalty to Counterspell');
  console.log('Split Shot & Elaborate Flourish passed.');
}

// Arcane Evolution (L4, PC2) & Occult Evolution (L4, PC2)
{
  const mkFeat = (id: string, name: string, level: number, publishedFeatSourceId: string) =>
    ({ id, name, level, category: 'Class' as const, summary: '', ruleStatus: 'automated' as const, publishedFeatSourceId });
  const arcBase = buildCharacterSheetFromDraft({ ...createRecommendedDraft('Sorcerer', 4), subclassName: 'Imperial (Arcane)', selectedFeats: [], selectedRank1Spells: ['Fear', 'Grease', 'Breathe Fire'], selectedRank2Spells: ['Darkness', 'Acid Grip', 'Blur'] });
  const arcFeat = mkFeat('arc-evo', 'Arcane Evolution', 4, 'feats:qxh4evekG28Gt1vj');
  const arcSheet = { ...arcBase, feats: [...arcBase.feats, arcFeat] };
  assert.equal(hasArcaneEvolution(arcBase, arcBase.spellcasters[0]), false);
  assert.equal(hasArcaneEvolution(arcSheet, arcSheet.spellcasters[0]), true);
  const sigPrepared = prepareArcaneEvolutionSpell(arcSheet, arcSheet.spellcasters[0], 'Fear', 1);
  const sigSheet = { ...arcSheet, spellcasters: [sigPrepared] };
  const fearOpt = buildCastOptions(sigSheet).find(o => o.spell.name === 'Fear')!;
  assert.deepEqual(fearOpt.ranks.map(r => r.rank), [1, 2], 'Arcane Evolution grants daily signature spell heightening');
  assert.equal(fearOpt.isSignature, true);
  assert.equal(sigPrepared.signatureSpells?.includes('Fear') ?? false, false, 'permanent signatureSpells unchanged');
  const learned = recordArcaneEvolutionLearned(arcSheet, arcSheet.spellcasters[0], 'Gust of Wind');
  assert.ok(learned.arcaneEvolutionBook?.includes('Gust of Wind'));
  assert.ok(arcaneEvolutionChoices(arcSheet, learned).some(c => c.name === 'Gust of Wind' && c.rank === 1 && !c.signature));
  const tempPrepared = prepareArcaneEvolutionSpell(arcSheet, learned, 'Gust of Wind', 1);
  const tempSheet = { ...arcSheet, spellcasters: [tempPrepared] };
  assert.ok(buildCastOptions(tempSheet).some(o => o.kind === 'spontaneous' && o.spell.name === 'Gust of Wind' && o.defaultRank === 1), 'Arcane Evolution temporarily adds learned spell to repertoire');

  const occBase = buildCharacterSheetFromDraft({ ...createRecommendedDraft('Sorcerer', 4), subclassName: 'Aberrant (Occult)', selectedFeats: [], selectedRank1Spells: ['Fear', 'Soothe', 'Bless'], selectedRank2Spells: ['Blur', 'Laughing Fit', 'See the Unseen'] });
  const occFeat = mkFeat('occ-evo', 'Occult Evolution', 4, 'feats:lL2fQJ2oRyBgga8Q');
  const occSheet = { ...occBase, feats: [...occBase.feats, occFeat] };
  assert.equal(hasOccultEvolution(occBase, occBase.spellcasters[0]), false);
  assert.equal(hasOccultEvolution(occSheet, occSheet.spellcasters[0]), true);
  const occChoices = occultEvolutionChoices(occSheet, occSheet.spellcasters[0]);
  assert.ok(occChoices.some(c => c.name === 'Command' && c.rank === 1), 'mental occult spell offered');
  assert.equal(occChoices.some(c => c.name === 'Fear'), false, 'already-known spell excluded');
  const picked = selectOccultEvolutionSpell(occSheet, occSheet.spellcasters[0], 'Command', 1);
  assert.deepEqual(picked.occultEvolutionSpell, { name: 'Command', rank: 1 });
  assert.ok(buildCastOptions({ ...occSheet, spellcasters: [picked] }).some(o => o.kind === 'spontaneous' && o.spell.name === 'Command' && o.defaultRank === 1), 'Occult Evolution adds temporary mental occult spell');
  assert.deepEqual(selectOccultEvolutionSpell(occSheet, picked, 'Paranoia', 2).occultEvolutionSpell, { name: 'Command', rank: 1 }, 'once per day');
  assert.equal(clearOccultEvolutionSpell(picked).occultEvolutionSpell, undefined, 'clears on daily preparations');
  console.log('Arcane Evolution & Occult Evolution passed.');
}

// Tap into Blood — Arcane Recall Knowledge (Arcana for any subject, crit fail -> fail)
{
  const sheet = buildCharacterSheetFromDraft({ ...createRecommendedDraft('Sorcerer', 1), subclassName: 'Imperial (Arcane)', selectedFeats: [] });
  const base = initializeCombatants([sheet], speedEncounter, []).find(c => c.side === 'pc')!;
  const tapFeat = { id: 'tap-arc', name: 'Tap into Blood', level: 1, category: 'Class' as const, summary: '', ruleStatus: 'automated' as const };
  const bloodedArc = {
    ...base,
    feats: [...(base.feats ?? []), tapFeat],
    compiledEffects: { groups: [{ id: 'bm', ownerId: base.id, sourceId: 'sorcerer:blood-magic:' + base.id, duration: { kind: 'turns' as const, actorId: base.id, boundary: 'start' as const, remaining: 1 }, members: [] }], modifiers: [], conditions: [] },
  } as unknown as typeof base;
  const beast = { ...base, id: 'rk-beast', name: 'Wolf', side: 'enemy' as const, recallKnowledgeSkills: ['nature' as const], recallKnowledgeDC: 30, traits: ['animal', 'beast'], feats: [], spellcasters: [], focusSpells: [], compiledEffects: undefined };
  assert.equal(getRecallSkillOptions(base, beast).some(o => o.id === 'tap-into-blood:arcana'), false, 'requires Tap into Blood + active blood magic');
  const tapOpt = getRecallSkillOptions(bloodedArc, beast).find(o => o.id === 'tap-into-blood:arcana');
  assert.ok(tapOpt, 'Arcane Tap into Blood offers Arcana on a Nature-only beast');
  const res = resolveOrganizedPlayRecallKnowledge(bloodedArc, beast, RECALL_QUESTIONS[0].key, null, tapOpt, false, { roll: () => 1, next: () => 0.5, factId: () => 'tap-fact' });
  assert.equal(res.settledDegree, 'failure', 'Tap into Blood Arcane upgrades critical failure to failure');
  console.log('Tap into Blood Arcane Recall Knowledge passed.');
}
