import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
import {dispatchCombatAction,initialCombatantSnapshot,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {combatPromptDecision,pendingCombatPrompt} from '../src/lib/rules/integration/combatPrompt';
import {l4ClassFeatRequest} from '../src/lib/rules/integration/l4ClassFeatActions';
import {siloCropRequest} from '../src/lib/rules/integration/createDiversion';
import {planAttackAid} from '../src/lib/rules/integration/preparedAid';
import {CROP_PROTECTION,QUICK_HARVEST,SILO_CROP,inCrop,scarecrowDamage} from '../src/lib/rules/integration/bellflowerCrop';
import {quietAlliesGroupModifier} from '../src/lib/rules/exploration/lowLevelSkillFeats';
import {detectionFor} from '../src/lib/rules/combat/stealthDetection';
import {enemy,geometry,hero} from './rules-atomic-strike.core-reactions-checkpoints.cases';

const feat=(name:string,level:number)=>({...classifyImportedFeat(name,'Archetype',level),slot:'Free Archetype '+level});
const feats=[feat('Bellflower Tiller Dedication',2),feat('Crop Protection',4),feat('Quick Harvest',6),feat('Silo Crop',6),feat('Garden Path',8),feat('Practiced Guidance',8),feat('Scarecrow',8)];
const tiller={...hero,level:8,x:2,y:2,sourceCharacterId:'tiller',languages:['common'],skills:{...hero.skills,deception:30},skillRanks:{...hero.skillRanks,deception:4,stealth:4},feats} as Combatant;
const one={...hero,id:'one',name:'One',sourceCharacterId:'one',x:4,y:2,feats:[],reactionAvailable:false} as Combatant;
const two={...one,id:'two',name:'Two',sourceCharacterId:'two',x:4,y:3} as Combatant;
const guide={...one,id:'guide',name:'Guide',sourceCharacterId:undefined,x:2,y:4} as Combatant;
const foe={...enemy,id:'e1',x:3,y:2,maxHp:300,currentHp:300,conditions:[],languages:['common'],perception:5} as Combatant;
const encounter={...geometry.encounter,id:'crop'},at=(turnOwnerId:string)=>({...geometry,encounter,strike:{...geometry.strike,encounter,turnOwnerId,nowSeconds:600,defensiveWindows:true,outcomeWindows:true}});
type Snapshot=ReturnType<typeof initialCombatantSnapshot>;
const who=(s:Snapshot,id:string)=>s.state.find(c=>c.id===id)!;
const go=(s:Snapshot,r:Parameters<typeof dispatchCombatAction>[1],next=.6,owner='hero')=>dispatchCombatAction(s,r,s.revision,at(owner),{next:()=>next});
const ok=(d:ReturnType<typeof go>)=>d.route.route==='resolver'&&d.route.result.status==='completed';

// The crop: the party's characters within 60 feet; Quick Harvest adds anyone else you can see.
{
 assert.deepEqual([one,guide,{...one,x:20},foe,tiller].map(c=>inCrop(tiller,c)),[true,false,false,false,false]);
 const s=initialCombatantSnapshot([tiller,one,guide,foe]),done=go(s,l4ClassFeatRequest('q','hero',QUICK_HARVEST,['guide']));
 assert.ok(ok(done),JSON.stringify(done.route).slice(0,400));
 assert.ok(inCrop(tiller,who(done.snapshot,'guide')));
 assert.ok(!ok(go(s,l4ClassFeatRequest('q2','hero',QUICK_HARVEST,['one']))),'already crop');
}
// Silo Crop: one or two of the crop are hidden, not the tiller.
{
 const s=initialCombatantSnapshot([tiller,one,two,foe]),done=go(s,siloCropRequest('silo','hero',['one','two'],['e1']),.9);
 assert.ok(ok(done),JSON.stringify(done.route).slice(0,500));
 assert.deepEqual(['hero','one','two'].map(id=>detectionFor(who(done.snapshot,id).conditions,'e1')),['observed','hidden','hidden']);
 assert.equal(who(done.snapshot,'hero').actionsRemaining,tiller.actionsRemaining-1);
 const single=go(s,siloCropRequest('silo1','hero',['one'],['e1']),.9);
 assert.deepEqual(['one','two'].map(id=>detectionFor(who(single.snapshot,id).conditions,'e1')),['hidden','observed']);
 assert.ok(!ok(go(initialCombatantSnapshot([{...tiller,feats:feats.filter(f=>f.publishedFeatSourceId!==SILO_CROP)},one,foe]),siloCropRequest('silo2','hero',['one'],['e1']),.9)));
}
// Scarecrow: the weapon's dice beside two of the crop. Practiced Guidance: a success to Aid becomes a critical one.
{
 assert.deepEqual([scarecrowDamage([tiller,one,two,foe],tiller,foe,2),scarecrowDamage([tiller,one,foe],tiller,foe,2)],[2,0]);
 const plain={...tiller.weapons[0],attackBonus:5},aid=(me:Combatant,who:Combatant)=>planAttackAid([me,who],me,who,plain,[],()=>12).degree;
 assert.deepEqual([aid(tiller,one),aid(tiller,guide),aid({...tiller,feats:[]},one)],['criticalSuccess','success','success']);
}
// Garden Path lends Quiet Allies to a group that has nobody with it.
{
 const members=[{owner:tiller,modifier:12},{owner:one,modifier:5}] as never;
 assert.deepEqual([quietAlliesGroupModifier(tiller as never,members),quietAlliesGroupModifier(tiller as never,members,true)],[undefined,5]);
}
// Crop Protection: a Strike before the foe's own attack, and +1 AC when it hits.
{
 const claw=enemy.weapons.find(w=>!w.isRanged)!,guard={...tiller,actionsRemaining:0,reactionAvailable:true} as Combatant,attacker={...foe,actionsRemaining:3} as Combatant;
 const play=(use:boolean,f=attacker,me=guard,next=.6)=>{
  const paused=go(initialCombatantSnapshot([me,one,f]),strikeRequest('hit','e1','one',claw.id),next,'e1'),prompt=pendingCombatPrompt(paused.snapshot);
  if(!prompt)return {prompt,snapshot:paused.snapshot,check:undefined};
  const snapshot=resumeCombatAction(paused.snapshot,combatPromptDecision(prompt,use?prompt.choices[0].id:null),paused.snapshot.revision,at('e1'),{next:()=>next}).snapshot;
  return {prompt,snapshot,check:snapshot.receipts[0]?.events.filter(e=>e.type==='check.before'&&e.data.kind==='attack'&&e.actorId==='e1').at(-1)?.data};
 };
 const used=play(true),passed=play(false);
 assert.ok(used.prompt?.choices.every(c=>c.actionId===CROP_PROTECTION)&&used.prompt.reactorId==='hero');
 assert.ok(who(used.snapshot,'e1').currentHp<300&&!who(used.snapshot,'hero').reactionAvailable);
 assert.ok(used.check&&passed.check,JSON.stringify(used.snapshot.receipts[0]?.events.map(e=>[e.type,e.actorId,e.data.kind])));
 assert.equal(Number(used.check.ac??used.check.dc)-Number(passed.check.ac??passed.check.dc),1);
 assert.ok(who(passed.snapshot,'hero').reactionAvailable);
 const felled=play(true,{...attacker,currentHp:1});
 assert.deepEqual([felled.check,who(felled.snapshot,'one').currentHp],[undefined,one.currentHp],'a fallen attacker never attacks');
 assert.equal(play(true,attacker,{...guard,x:0,y:2}).prompt,null,'the attacker must be in reach');
 assert.equal(play(true,attacker,{...guard,feats:[feats[0]]}).prompt,null);
}
console.log('Bellflower Tiller: the crop, Crop Protection, Quick Harvest, Silo Crop, Garden Path, Practiced Guidance and Scarecrow passed.');
