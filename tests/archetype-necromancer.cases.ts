import assert from 'node:assert/strict';
import type {CharacterSheet,Combatant,GridTile} from '../src/types/pf2e';
import {lookupCompendiumFeat} from '../src/lib/pf2eRulesCompendium';
import {advancementFeatSlots,advancementFeatCandidates,acquireAdvancementFeat} from '../src/lib/advancementFeatChoices';
import {archetypeSpellChoices,acquireArchetypeSpell} from '../src/lib/rules/spellcasting/archetypeSlots';
import {dedicationCantripChoices} from '../src/lib/archetypeDedications';
import {archetypeThrallCaster} from '../src/lib/rules/integration/archetypeThrallAuthority';
import {planCreateArchetypeThrall,planCreateThralls,thrallProfile,planThrallSacrifice,settleThrallDestruction} from '../src/lib/rules/integration/thrallLifecycle';
import {buildCastOptions} from '../src/lib/spellcasting';

export function runNecromancerArchetypeCases(base:CharacterSheet){
 const actor={...base,source:'builder' as const,attributes:{...base.attributes,int:2},spellcasters:[],focusSpells:[],focusPointsMax:0,focusPointsCurrent:0};
 const root=lookupCompendiumFeat('Necromancer Dedication')!;
 for(const kind of ['class','free-archetype'] as const){
  const index=advancementFeatSlots(actor.className,2,true)!.findIndex(s=>s.kind===kind);
  const option=advancementFeatCandidates(actor,index,[root],true)[0]?.parameterChoices?.options[0];
  assert.ok(option);
  const got=acquireAdvancementFeat(actor,{slotIndex:index,sourceId:root.sourceId!,extra:option},true);
  assert.ok(got.ok,JSON.stringify(got));
  const pc=got.character,sc=pc.spellcasters[0];
  assert.equal(archetypeThrallCaster(pc),sc);
  assert.ok(pc.skills.occultism.profRank>=2);
  assert.deepEqual(pc.focusSpells,[]);
  assert.equal(pc.focusPointsMax,0);
  assert.deepEqual(archetypeSpellChoices(sc,pc.feats,2,{}),[{rank:0,remaining:4}]);
  let dirge=sc;
  for(const n of dedicationCantripChoices('occult')){
   dirge=acquireArchetypeSpell(dirge,pc.feats,2,{},0,n);
   if(dirge.spells.length===4)break;
  }
  assert.equal(dirge.spells.length,4);
  assert.equal(dirge.preparedCantrips?.length,2);
  const combat={id:'owner',name:'Owner',side:'pc',className:pc.className,level:2,feats:pc.feats,spellcasters:[dirge],focusSpells:[],conditions:[],x:1,y:1,zFt:0,size:'Medium',defeated:false,currentHp:20,maxHp:20,actionsRemaining:3,attacksThisTurn:0,reactionAvailable:true} as unknown as Combatant;
  assert.equal(thrallProfile(combat)?.speedFt,15);
  assert.equal(thrallProfile(combat)?.bloodHealing,0);
  assert.equal(thrallProfile({...combat,feats:[]}),undefined);
  const state={combatants:[combat],thralls:[]},geometry={gridWidth:15,gridHeight:15,tiles:new Map<string,GridTile>()};
  const request={ownerId:combat.id,turnOwnerId:combat.id,occurrenceId:'first',placements:[{x:2,y:1,size:'Medium' as const}],clock:{encounterId:'fight',round:1}};
  assert.equal(planCreateThralls(state,geometry,{...request,placements:[...request.placements,{x:3,y:1,size:'Small'}]}),undefined);
  assert.equal(planCreateArchetypeThrall(state,geometry,{...request,turnOwnerId:'other'}),undefined);
  assert.equal(planCreateArchetypeThrall(state,geometry,{...request,placements:[{x:14,y:14,size:'Medium'}]}),undefined);
  const made=planCreateArchetypeThrall(state,geometry,request);
  assert.ok(made);
  assert.equal(made.created.length,1);
  assert.equal(made.combatants[0].actionsRemaining,2);
  assert.equal(combat.actionsRemaining,3);
  assert.equal(planCreateArchetypeThrall(made,geometry,{...request,occurrenceId:'second',placements:[{x:3,y:1,size:'Small'}]}),undefined);
  assert.equal(planThrallSacrifice(made,combat.id,made.created[0].id,'fight',geometry.tiles)?.bloodHealing,0);
  const destroyed=settleThrallDestruction(made,[made.created[0].id],'fight');
  assert.ok(destroyed);
  assert.equal(destroyed.thralls.length,0);
  assert.deepEqual(destroyed.healing,[]);
  const nextLevel={...pc,level:4,spellcasters:[{...dirge,attackBonus:dirge.attackBonus+2,spellDC:dirge.spellDC+2}]};
  const slot=advancementFeatSlots(pc.className,4,true)!.findIndex(s=>s.kind==='free-archetype');
  for(const name of ['Basic Necromancer Spellcasting','Necrotic Bomber','Thrall Charger']){
   const feat=lookupCompendiumFeat(name)!;
   const next=acquireAdvancementFeat(nextLevel,{slotIndex:slot,sourceId:feat.sourceId!},true);
   assert.ok(next.ok,JSON.stringify(next));
   const owner=next.character;
   if(name==='Basic Necromancer Spellcasting'){
    assert.equal(owner.spellcasters[0].slotsMax[1],1);
    assert.deepEqual(archetypeSpellChoices(owner.spellcasters[0],owner.feats,4,{}),[{rank:1,remaining:2}]);
   }else{
    const cantrip=name==='Thrall Charger';
    assert.equal(owner.focusPointsMax,cantrip?0:1);
    assert.equal(owner.focusSpells.length,1);
    const cast=buildCastOptions(owner).find(o=>o.key.startsWith('f-'));
    assert.equal(cast?.kind,cantrip?'cantrip':'focus');
    assert.equal(cast?.casterIndex,0);
    assert.ok(cast?.spell.manualOnly);
    assert.ok(!buildCastOptions({...owner,feats:pc.feats}).some(o=>o.key.startsWith('f-')));
   }
  }
 }
}
