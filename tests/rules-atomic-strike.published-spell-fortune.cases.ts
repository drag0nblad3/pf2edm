import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatActions';
import {areaSaveSpellRequest,previewDirectSaveSpell,executeDirectSaveSpell,resumeDirectSaveSpell} from '../src/lib/rules/integration/atomicSpellSave';
import {pendingCombatPrompt,combatPromptDecision} from '../src/lib/rules/integration/combatPrompt';
import {buildCastOptions} from '../src/lib/spellcasting';
import {resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {hero} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {spellHero,directCaster,spellGeometry} from './rules-atomic-strike.spell-transactions.cases';
 // Actual admitted area spell: friendly-fire saves use the same native fortune
 // window, with only the recipient's Hero Point spent, not the caster's.
{
 const spell=resolveSpellEntry('Breathe Fire',1,'arcane',1);
 const caster:Combatant={...spellHero,x:1,y:1,heroPoints:1,spellcasters:[{...directCaster,slotsMax:{1:1},slotsUsed:{},spells:[spell]}]};
 const ally:Combatant={...hero,id:'area-save-ally',x:2,y:1,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:0,will:0},heroPoints:1,reactionAvailable:false};
 const initial=initialCombatantSnapshot([caster,ally]);
 const selection={actorId:caster.id,optionKey:buildCastOptions(caster)[0].key,rank:1,actionCost:2 as const};
 const geom={...spellGeometry,outcomeWindows:true,defensiveWindows:true};
 const request=areaSaveSpellRequest('published-breathe-fire-fortune',selection,{x:2,y:1},initial.state,spell,geom);
 assert.ok(request);
 assert.deepEqual(request.targetIds,[ally.id]);
 assert.ok(previewDirectSaveSpell(initial,request,geom).allowed,JSON.stringify(previewDirectSaveSpell(initial,request,geom)));
 assert.equal(previewDirectSaveSpell(initial,request,{...geom,outcomeWindows:false}).allowed,false);
 const offered=executeDirectSaveSpell(initial,request,0,geom,{next:()=>.1});
 assert.equal(offered.status,'pending',JSON.stringify(offered));
 assert.deepEqual(offered.snapshot.state,initial.state);
 const prompt=pendingCombatPrompt(offered.snapshot)!;
 assert.equal(prompt.reactorId,ally.id);
 assert.equal(prompt.choices[0].actionId,'fortune:hero-point');
 const accept=combatPromptDecision(prompt,prompt.choices[0].id),keep=combatPromptDecision(prompt,null);
 const improved=resumeDirectSaveSpell(offered.snapshot,request,accept,geom,{next:()=>.99});
 const ordinary=resumeDirectSaveSpell(offered.snapshot,request,keep,geom,{next:()=>.1});
 assert.equal(improved.status,'completed',JSON.stringify(improved));
 assert.equal(ordinary.status,'completed',JSON.stringify(ordinary));
 assert.equal(improved.snapshot.state[0].actionsRemaining,1);
 assert.equal(improved.snapshot.state[0].heroPoints,1);
 assert.equal(improved.snapshot.state[0].spellcasters?.[0].slotsUsed[1],1);
 assert.equal(improved.snapshot.state[1].heroPoints,0);
 assert.equal(improved.snapshot.state[1].currentHp,100);
 assert.equal(ordinary.snapshot.state[1].heroPoints,1);
 assert.ok(ordinary.snapshot.state[1].currentHp<100);
 assert.deepEqual(resumeDirectSaveSpell(improved.snapshot,request,accept,geom,{next:()=>{throw Error('No reroll on replay');}}).snapshot,improved.snapshot);
}
console.log('Admitted area spell recipient Hero Point choice, single spell payment and replay passed.');

// Divine Grace (champion L2 reaction): +2 circumstance to a save against a
// spell, chosen before the roll in the shared save-response window.
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {saveResponsePossible} from '../src/lib/rules/integration/nativeSaveResponses';
{
 const spell=resolveSpellEntry('Breathe Fire',1,'arcane',1);
 const caster:Combatant={...spellHero,x:1,y:1,spellcasters:[{...directCaster,slotsMax:{1:1},slotsUsed:{},spells:[spell]}]};
 const grace={...classifyImportedFeat('Divine Grace','Class',2),slot:'Level 2 Class'};
 const champion:Combatant={...hero,id:'divine-grace-champion',className:'Champion',level:2,x:2,y:1,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:0,will:0},heroPoints:0,reactionAvailable:true,feats:[grace]};
 assert.equal(saveResponsePossible(champion,{save:'reflex',traits:['fire'],magical:true,spell:true}),true);
 assert.equal(saveResponsePossible(champion,{save:'reflex',traits:['fire'],magical:true}),false,'Divine Grace needs a spell, not just a magical effect');
 assert.equal(saveResponsePossible({...champion,reactionAvailable:false},{save:'reflex',traits:[],magical:true,spell:true}),false);
 assert.equal(saveResponsePossible({...champion,feats:[]},{save:'reflex',traits:[],magical:true,spell:true}),false);
 const initial=initialCombatantSnapshot([caster,champion]);
 const selection={actorId:caster.id,optionKey:buildCastOptions(caster)[0].key,rank:1,actionCost:2 as const};
 const geom={...spellGeometry,outcomeWindows:true,defensiveWindows:true};
 const request=areaSaveSpellRequest('divine-grace-breathe-fire',selection,{x:2,y:1},initial.state,spell,geom);
 assert.ok(request);
 const offered=executeDirectSaveSpell(initial,request,0,geom,{next:()=>.5});
 assert.equal(offered.status,'pending',JSON.stringify(offered));
 const prompt=pendingCombatPrompt(offered.snapshot)!;
 assert.equal(prompt.reactorId,champion.id);
 assert.deepEqual(prompt.choices.map(c=>c.actionId),['reaction:divine-grace']);
 const used=resumeDirectSaveSpell(offered.snapshot,request,combatPromptDecision(prompt,prompt.choices[0].id),geom,{next:()=>.5});
 const declined=resumeDirectSaveSpell(offered.snapshot,request,combatPromptDecision(prompt,null),geom,{next:()=>.5});
 assert.equal(used.status,'completed',JSON.stringify(used));
 assert.equal(declined.status,'completed',JSON.stringify(declined));
 const check=(s:typeof used)=>s.snapshot.receipts.at(-1)!.events.find(e=>e.type==='check.degree'&&e.data.subjectId===champion.id)!.data;
 assert.equal(Number(check(used).total),Number(check(declined).total)+2);
 assert.equal(used.snapshot.receipts.at(-1)!.changes.find(c=>c.type==='spell.save-outcome'&&c.entityId===champion.id)?.data.divineGrace,true);
 assert.equal(used.snapshot.state[1].reactionAvailable,false);
 assert.equal(declined.snapshot.state[1].reactionAvailable,true);
 assert.deepEqual(resumeDirectSaveSpell(used.snapshot,request,combatPromptDecision(prompt,prompt.choices[0].id),geom,{next:()=>{throw Error('No reroll on replay');}}).snapshot,used.snapshot);
}
console.log('Divine Grace spell-save reaction, reaction debit and replay passed.');

// Emotional Push (bard L2 reaction): an enemy fails its save against an
// emotion spell, so it is off-guard against the bard's next attack.
import {directSaveSpellRequest} from '../src/lib/rules/integration/atomicSpellSave';
import {saveEnemy} from './rules-atomic-strike.spell-transactions.cases';
import {isOffGuardAgainst} from '../src/lib/rules/combat/defensiveGeometry';
import {consumeFeintAttackEffects} from '../src/lib/rules/integration/feintAttackEffects';
{
 const fear=resolveSpellEntry('Fear',1,'occult',1);
 const push={...classifyImportedFeat('Emotional Push','Class',2),slot:'Level 2 Class'};
 const bard:Combatant={...spellHero,className:'Bard',level:2,reactionAvailable:true,feats:[push],spellcasters:[{...directCaster,tradition:'occult',slotsMax:{1:1},slotsUsed:{},spells:[fear]}]};
 const foe:Combatant={...saveEnemy,x:3,y:0,saves:{fortitude:0,reflex:0,will:-20}};
 const initial=initialCombatantSnapshot([bard,foe]);
 const selection={actorId:bard.id,optionKey:buildCastOptions(bard)[0].key,rank:1,actionCost:2 as const};
 const geom={...spellGeometry,turnOwnerId:bard.id,outcomeWindows:true,defensiveWindows:true};
 const request=directSaveSpellRequest('emotional-push-fear',selection,foe.id);
 const offered=executeDirectSaveSpell(initial,request,0,geom,{next:()=>.5});
 assert.equal(offered.status,'pending',JSON.stringify(offered));
 const prompt=pendingCombatPrompt(offered.snapshot)!;
 assert.equal(prompt.reactorId,bard.id);
 assert.deepEqual(prompt.choices.map(c=>c.actionId),['reaction:emotional-push']);
 const used=resumeDirectSaveSpell(offered.snapshot,request,combatPromptDecision(prompt,prompt.choices[0].id),geom,{next:()=>.5});
 assert.equal(used.status,'completed',JSON.stringify(used));
 const b=used.snapshot.state.find(c=>c.id===bard.id)!,f=used.snapshot.state.find(c=>c.id===foe.id)!;
 assert.equal(b.reactionAvailable,false);
 assert.ok(f.conditions.some(c=>c.name==='Frightened'));
 assert.equal(isOffGuardAgainst(f,b,used.snapshot.state).offGuard,true);
 assert.equal(isOffGuardAgainst(f,consumeFeintAttackEffects(b,f.id,false),used.snapshot.state).offGuard,false,'consumed by the next attack');
 assert.deepEqual(resumeDirectSaveSpell(used.snapshot,request,combatPromptDecision(prompt,prompt.choices[0].id),geom,{next:()=>{throw Error('no reroll');}}).snapshot,used.snapshot);
 const declined=resumeDirectSaveSpell(offered.snapshot,request,combatPromptDecision(prompt,null),geom,{next:()=>.5});
 assert.equal(declined.snapshot.state.find(c=>c.id===bard.id)!.reactionAvailable,true);
 // A successful save offers nothing.
 const strong=executeDirectSaveSpell(initialCombatantSnapshot([bard,{...foe,saves:{fortitude:0,reflex:0,will:40}}]),request,0,geom,{next:()=>.5});
 assert.equal(strong.status,'completed',JSON.stringify(strong));
}
console.log('Emotional Push: failed emotion-spell save reaction, next-attack off-guard and replay passed.');

// Charmed Life (swashbuckler L2 reaction): +2 circumstance to any save
// before the roll; a success grants panache until the end of the next turn.
{
 const spell=resolveSpellEntry('Breathe Fire',1,'arcane',1);
 const caster:Combatant={...spellHero,x:1,y:1,spellcasters:[{...directCaster,slotsMax:{1:1},slotsUsed:{},spells:[spell]}]};
 const charmed={...classifyImportedFeat('Charmed Life','Class',2),slot:'Level 2 Class'};
 const make=(reflex:number):Combatant=>({...hero,id:'charmed-swash',className:'Swashbuckler',level:2,x:2,y:1,currentHp:100,maxHp:100,saves:{fortitude:0,reflex,will:0},heroPoints:0,reactionAvailable:true,feats:[charmed]});
 assert.equal(saveResponsePossible(make(0),{save:'will',traits:[],magical:false,turnOwnerId:'enemy'}),true,'any save, not only spells');
 assert.equal(saveResponsePossible(make(0),{save:'will',traits:[],magical:false}),false,'needs the turn owner to time panache');
 const geom={...spellGeometry,outcomeWindows:true,defensiveWindows:true,turnOwnerId:caster.id};
 const run=(reflex:number,accept:boolean)=>{
  const initial=initialCombatantSnapshot([caster,make(reflex)]);
  const selection={actorId:caster.id,optionKey:buildCastOptions(caster)[0].key,rank:1,actionCost:2 as const};
  const request=areaSaveSpellRequest('charmed-life-'+reflex,selection,{x:2,y:1},initial.state,spell,geom)!;
  const offered=executeDirectSaveSpell(initial,request,0,geom,{next:()=>.5});
  assert.equal(offered.status,'pending',JSON.stringify(offered));
  const prompt=pendingCombatPrompt(offered.snapshot)!;
  assert.deepEqual(prompt.choices.map(c=>c.actionId),['reaction:charmed-life']);
  const done=resumeDirectSaveSpell(offered.snapshot,request,combatPromptDecision(prompt,accept?prompt.choices[0].id:null),geom,{next:()=>.5});
  assert.equal(done.status,'completed',JSON.stringify(done));
  assert.deepEqual(resumeDirectSaveSpell(done.snapshot,request,combatPromptDecision(prompt,accept?prompt.choices[0].id:null),geom,{next:()=>{throw Error('No reroll on replay');}}).snapshot,done.snapshot);
  const degree=done.snapshot.receipts.at(-1)!.events.find(e=>e.type==='check.degree'&&e.data.subjectId==='charmed-swash')!.data;
  return {swash:done.snapshot.state[1],degree};
 };
 const success=run(20,true);
 assert.ok(['success','criticalSuccess'].includes(String(success.degree.degree)));
 assert.equal(success.swash.reactionAvailable,false);
 const panache=success.swash.conditions.find(c=>c.name==='Panache');
 assert.deepEqual(panache&&[panache.durationRounds,panache.expiresAt,panache.expiresOnId],[1,'end','charmed-swash']);
 assert.equal(Number(success.degree.total),Number(run(20,false).degree.total)+2);
 assert.ok(!run(20,false).swash.conditions.some(c=>c.name==='Panache'),'no reaction, no panache');
 const failed=run(-20,true);
 assert.ok(['failure','criticalFailure'].includes(String(failed.degree.degree)));
 assert.equal(failed.swash.reactionAvailable,false);
 assert.ok(!failed.swash.conditions.some(c=>c.name==='Panache'),'no panache on a failed save');
}
console.log('Charmed Life: +2 save reaction, panache only on success, replay passed.');
// Divine Aegis (oracle L2 reaction): +1 circumstance before a save against a nondivine magical effect.
{
 const spell=resolveSpellEntry('Breathe Fire',1,'arcane',1);
 const caster:Combatant={...spellHero,x:1,y:1,spellcasters:[{...directCaster,slotsMax:{1:1},slotsUsed:{},spells:[spell]}]};
 const aegis={...classifyImportedFeat('Divine Aegis','Class',2),slot:'Level 2 Class'};
 const oracle:Combatant={...hero,id:'aegis-oracle',className:'Oracle',level:2,x:2,y:1,currentHp:100,maxHp:100,saves:{fortitude:0,reflex:5,will:0},heroPoints:0,reactionAvailable:true,feats:[aegis]};
 assert.equal(saveResponsePossible(oracle,{save:'will',traits:['divine'],magical:true}),false,'not against divine effects');
 assert.equal(saveResponsePossible(oracle,{save:'will',traits:[],magical:false}),false,'magical effects only');
 const geom={...spellGeometry,outcomeWindows:true,defensiveWindows:true,turnOwnerId:caster.id};
 const run=(accept:boolean)=>{
  const initial=initialCombatantSnapshot([caster,oracle]);
  const selection={actorId:caster.id,optionKey:buildCastOptions(caster)[0].key,rank:1,actionCost:2 as const};
  const request=areaSaveSpellRequest('divine-aegis-'+accept,selection,{x:2,y:1},initial.state,spell,geom)!;
  const offered=executeDirectSaveSpell(initial,request,0,geom,{next:()=>.5});
  const prompt=pendingCombatPrompt(offered.snapshot)!;
  assert.deepEqual(prompt.choices.map(c=>c.actionId),['reaction:divine-aegis']);
  const done=resumeDirectSaveSpell(offered.snapshot,request,combatPromptDecision(prompt,accept?prompt.choices[0].id:null),geom,{next:()=>.5});
  assert.equal(done.status,'completed',JSON.stringify(done));
  return {oracle:done.snapshot.state[1],degree:done.snapshot.receipts.at(-1)!.events.find(e=>e.type==='check.degree'&&e.data.subjectId==='aegis-oracle')!.data};
 };
 const yes=run(true),no=run(false);
 assert.equal(yes.oracle.reactionAvailable,false);assert.equal(no.oracle.reactionAvailable,true);
 assert.equal(Number(yes.degree.total),Number(no.degree.total)+1);
 console.log('Divine Aegis: +1 save reaction against nondivine magic.');
}
// Rapid Response on the shared spell damage path: a save spell drops a PC and
// the cleric ally Strides toward them.
{
 const spell=resolveSpellEntry('Breathe Fire',1,'arcane',1);
 const caster:Combatant={...spellHero,x:1,y:1,spellcasters:[{...directCaster,slotsMax:{1:1},slotsUsed:{},spells:[spell]}]};
 const fallen:Combatant={...hero,id:'rr-spell-fallen',x:2,y:1,currentHp:1,maxHp:20,saves:{fortitude:0,reflex:-20,will:0},heroPoints:0};
 const cleric:Combatant={...hero,id:'rr-spell-cleric',className:'Cleric',level:2,x:2,y:7,heroPoints:0,reactionAvailable:true,feats:[{...classifyImportedFeat('Rapid Response','Class',2),slot:'Level 2 Class'}]};
 const geom={...spellGeometry,outcomeWindows:true,defensiveWindows:true,turnOwnerId:caster.id};
 const initial=initialCombatantSnapshot([caster,fallen,cleric]);
 const selection={actorId:caster.id,optionKey:buildCastOptions(caster)[0].key,rank:1,actionCost:2 as const};
 const request=areaSaveSpellRequest('rapid-response-fire',selection,{x:2,y:1},initial.state,spell,geom)!;
 const offered=executeDirectSaveSpell(initial,request,0,geom,{next:()=>.5});
 assert.equal(offered.status,'pending',JSON.stringify(offered));
 const prompt=pendingCombatPrompt(offered.snapshot)!;
 assert.equal(prompt.reactorId,cleric.id);
 assert.ok(prompt.choices.length>1&&prompt.choices.every(c=>c.actionId.startsWith('reaction:rapid-response:')));
 assert.match(prompt.choices[0].label,/Rapid Response .* to square/);
 const done=resumeDirectSaveSpell(offered.snapshot,request,combatPromptDecision(prompt,prompt.choices[0].id),geom,{next:()=>.5});
 assert.equal(done.status,'completed',JSON.stringify(done));
 const moved=done.snapshot.state.find(c=>c.id===cleric.id)!;
 assert.equal(moved.reactionAvailable,false);
 assert.ok(moved.y<=2&&moved.y<7);
 assert.deepEqual(resumeDirectSaveSpell(done.snapshot,request,combatPromptDecision(prompt,prompt.choices[0].id),geom,{next:()=>{throw Error('No reroll on replay');}}).snapshot,done.snapshot);
 const declined=resumeDirectSaveSpell(offered.snapshot,request,combatPromptDecision(prompt,null),geom,{next:()=>.5});
 assert.equal(declined.snapshot.state.find(c=>c.id===cleric.id)!.y,7);
}
console.log('Rapid Response: spell damage drop opens the ally Stride reaction, replay passed.');
