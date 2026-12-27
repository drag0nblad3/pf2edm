import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {hero,enemy,geometry} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {createRecommendedDraft,buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {initialCombatantSnapshot,previewBasicAction,dispatchCombatAction} from '../src/lib/rules/integration/basicCombatActions';
import {TAUNT,tauntedEnemy,guardianTauntContributions,settleTauntedHostileAction,tauntIssue} from '../src/lib/rules/integration/guardianActions';
import {tauntRequest} from '../src/lib/rules/integration/guardianTauntAction';
import {advanceCombatOwnedEffects} from '../src/lib/rules/integration/liveCompiledEffects';

const sheet=buildCharacterSheetFromDraft(createRecommendedDraft('Guardian',1));
const guardian:Combatant={...hero,className:'Guardian',level:1,feats:sheet.feats,conditions:[]};
const mindless:Combatant={...enemy,traits:['mindless'],immunities:['mental'],conditions:[]};
const ally:Combatant={...hero,id:'taunt-ally',x:0,y:1};
const encounter={...geometry.encounter,id:'taunt-test'};
const g={...geometry,encounter,strike:{...geometry.strike,encounter,turnOwnerId:guardian.id}};
for(const mode of ['visual','auditory','both'] as const){
 const start=initialCombatantSnapshot([guardian,mindless,ally]);
 const request=tauntRequest('taunt-'+mode,guardian.id,mindless.id,mode);
 const preview=previewBasicAction(start,request,g);
 assert.ok(preview.route==='resolver'&&preview.result.allowed,JSON.stringify(preview));
 const done=dispatchCombatAction(start,request,0,g,{next:()=>.5});
 assert.equal(done.snapshot.receipts[0]?.status,'completed');
 const a=done.snapshot.state[0];
 assert.equal(a.actionsRemaining,2);assert.equal(tauntedEnemy(a),mindless.id);
 assert.equal(guardianTauntContributions(done.snapshot.state,mindless.id,[ally.id],true).modifiers[0]?.value,-1);
 assert.equal(guardianTauntContributions(done.snapshot.state,mindless.id,[ally.id,guardian.id],true).modifiers.length,0);
 assert.ok(settleTauntedHostileAction(done.snapshot.state,mindless.id,[ally.id],true,'hostile')?.find(c=>c.id===mindless.id)?.conditions.some(c=>c.name==='Off-Guard'));
 assert.equal(tauntedEnemy(advanceCombatOwnedEffects(a,{kind:'turn',actorId:a.id,boundary:'start'})),undefined);
 assert.equal(tauntedEnemy(start.state[0]),undefined);
}
const deaf:Combatant={...mindless,conditions:[{name:'Deafened'}]};
const blind:Combatant={...mindless,conditions:[{name:'Blinded'}]};
assert.ok(tauntIssue([guardian,deaf],guardian.id,deaf.id,guardian.id,g.strike,'auditory'));
assert.equal(tauntIssue([guardian,deaf],guardian.id,deaf.id,guardian.id,g.strike,'visual'),undefined);
assert.ok(tauntIssue([guardian,blind],guardian.id,blind.id,guardian.id,g.strike,'visual'));
assert.equal(tauntIssue([guardian,blind],guardian.id,blind.id,guardian.id,g.strike,'auditory'),undefined);
const disabled:Combatant={...mindless,conditions:[{name:'Deafened'},{name:'Blinded'}]};
assert.ok(tauntIssue([guardian,disabled],guardian.id,disabled.id,guardian.id,g.strike,'both'));
const deafGuardian:Combatant={...guardian,conditions:[{name:'Deafened'}]};
for(const [natural,expected] of [[1,false],[20,true]] as const){
 const start=initialCombatantSnapshot([deafGuardian,mindless]);
 const done=dispatchCombatAction(start,tauntRequest('deaf-'+natural,guardian.id,mindless.id,'auditory'),0,g,{next:()=>natural===1?0:.999999});
 assert.equal(done.snapshot.state[0].actionsRemaining,2);
 assert.equal(tauntedEnemy(done.snapshot.state[0])===mindless.id,expected);
}
const grant=sheet.feats.find(f=>f.publishedFeatSourceId===TAUNT)!;
for(const invalid of [{...guardian,feats:[]},{...guardian,feats:[...sheet.feats,grant]},{...guardian,actionsRemaining:0}]){
 const start=initialCombatantSnapshot([invalid,mindless]);
 assert.equal(dispatchCombatAction(start,tauntRequest('taunt-invalid',guardian.id,mindless.id,'auditory'),0,g,{next:()=>.5}).snapshot.revision,0);
}
console.log('Native level-one Taunt: sensory selection, source ownership, payment, disruption, scope and expiration.');

// The existing native Taunt request and UI use one source-owned range.
import {guardianTauntRange} from '../src/lib/rules/integration/guardianActions';
{
 const feat={id:'feats:BcrBeAtl1sVyGmy1',publishedFeatSourceId:'feats:BcrBeAtl1sVyGmy1',name:'Long-Distance Taunt',summary:'',ruleStatus:'custom' as const,level:1,category:'Class' as const};
 const distant={...guardian,feats:[...(guardian.feats??[]),feat]};
 const wide={...encounter,gridWidth:40,gridHeight:40};
 const wideGeometry={...g,encounter:wide,tileMap:new Map(),strike:{...g.strike,encounter:wide,tileMap:new Map()}};
 const far={...mindless,x:distant.x+10,y:distant.y};
 assert.equal(guardianTauntRange(distant),120);
 assert.equal(guardianTauntRange(guardian),30);
 assert.ok(tauntIssue([guardian,far],guardian.id,far.id,guardian.id,wideGeometry.strike,'auditory'));
 const done=dispatchCombatAction(initialCombatantSnapshot([distant,far]),tauntRequest('long-taunt',distant.id,far.id,'auditory'),0,wideGeometry,{next:()=>.5});
 assert.equal(done.snapshot.state[0].actionsRemaining,2);
 assert.equal(tauntedEnemy(done.snapshot.state[0]),far.id);
 assert.ok(tauntIssue([distant,{...far,x:distant.x+25}],distant.id,far.id,distant.id,wideGeometry.strike,'auditory'));
 assert.equal(guardianTauntRange({...distant,feats:[...(guardian.feats??[]),{...feat,publishedFeatSourceId:'feats:wrong'}]}),30);
}

// Taunting Strike uses the same ownership, sensory and expiry rules even on a miss.
import {strikeVariantRequest} from '../src/lib/rules/integration/strikeVariants';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
{
 const feat=classifyImportedFeat('Taunting Strike','Class',2);
 const a={...guardian,level:2,feats:[...guardian.feats!,feat]};
 const req=strikeVariantRequest('taunting-strike',a.id,'feats:Um5owecqPW17dtl2',mindless.id,a.weapons[0].id);
 for(const natural of [1,20]){
  const done=dispatchCombatAction(initialCombatantSnapshot([a,{...mindless,currentHp:100,maxHp:100}]),req,0,g,{next:()=> (natural-.5)/20});
  assert.equal(done.snapshot.receipts.at(-1)?.status,'completed',JSON.stringify(done.route).slice(0,1000));
  assert.equal(done.snapshot.state[0].actionsRemaining,2);
  assert.equal(done.snapshot.state[0].attacksThisTurn,1);
  assert.equal(tauntedEnemy(done.snapshot.state[0]),mindless.id);
 }
 const blinded=dispatchCombatAction(initialCombatantSnapshot([a,blind]),req,0,g,{next:()=>0});
 assert.equal(blinded.snapshot.receipts.at(-1)?.status,'completed');
 assert.equal(tauntedEnemy(blinded.snapshot.state[0]),undefined,'visual-only Taunt must be perceived');
 assert.equal(dispatchCombatAction(initialCombatantSnapshot([{...a,feats:guardian.feats},mindless]),req,0,g,{next:()=>0}).snapshot.revision,0);
}
