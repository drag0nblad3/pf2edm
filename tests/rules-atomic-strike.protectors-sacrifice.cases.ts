import assert from 'node:assert/strict';
import type {Combatant} from '../src/types/pf2e';
import {classifyImportedFeat,resolveSpellEntry} from '../src/lib/pf2eCompendium';
import {pendingCombatPrompt,combatPromptDecision} from '../src/lib/rules/integration/combatPrompt';
import {hero,defensiveGeometry,enemy as attackerFixture,sword as bladeFixture} from './rules-atomic-strike.core-reactions-checkpoints.cases';
import {initialCombatantSnapshot,dispatchCombatAction,resumeCombatAction,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
 // Protector's Sacrifice transfers already-mitigated damage, without using
 // the caster's IWR or applying the original Strike's critical effects.
{
 const protector:Combatant={...hero,id:'protector',name:'Protector',x:2,y:1,level:4,focusPointsMax:2,focusPointsCurrent:1,feats:[classifyImportedFeat('Blessed One Dedication','Archetype',2),classifyImportedFeat('Blessed Sacrifice','Archetype',4)],focusSpells:[resolveSpellEntry("Protector's Sacrifice",2,'divine',4,true)],resistances:[{type:'all',value:100}],weaknesses:[{type:'all',value:100}],immunities:['all']};
 const victim:Combatant={...hero,currentHp:100,maxHp:100,resistances:[{type:'slashing',value:2}]};
 const foe={...attackerFixture,x:1,y:0,weapons:[{...bladeFixture,attackBonus:10}]};
 const request=strikeRequest('protector-sacrifice',foe.id,victim.id,bladeFixture.id);
 const geom={...defensiveGeometry,strike:{...defensiveGeometry.strike,outcomeWindows:true}};
 const initial=initialCombatantSnapshot([foe,victim,protector]);
 const offered=dispatchCombatAction(initial,request,0,geom,{next:()=>.5});
 const ui=pendingCombatPrompt(offered.snapshot)!;
 assert.equal(ui?.choices[0]?.actionId,'spells:rQYob0QMJ0I1U2sU');
 const settle=(choiceId:string|null)=>resumeCombatAction(JSON.parse(JSON.stringify(offered.snapshot)),combatPromptDecision(ui,choiceId),offered.snapshot.revision,geom,{next:()=>.5});
 const paid=settle(ui.choices[0].id),declined=settle(null);
 assert.ok(paid.route.route==='resolver'&&paid.route.result.status==='completed',JSON.stringify(paid.route));
 const get=(s:typeof paid.snapshot,id:string)=>s.state.find(c=>c.id===id)!;
 assert.equal(get(paid.snapshot,protector.id).focusPointsCurrent,0);
 assert.equal(get(paid.snapshot,protector.id).reactionAvailable,false);
 const redirected=protector.currentHp-get(paid.snapshot,protector.id).currentHp;
 assert.ok(redirected>0&&redirected<=6);
 assert.equal(get(paid.snapshot,victim.id).currentHp-get(declined.snapshot,victim.id).currentHp,redirected);
 assert.equal(get(declined.snapshot,protector.id).focusPointsCurrent,1);
 assert.equal(get(declined.snapshot,protector.id).currentHp,protector.currentHp);
 assert.equal(dispatchCombatAction(initialCombatantSnapshot([foe,victim,{...protector,x:20}]),request,0,geom,{next:()=>.5}).snapshot.pending,undefined);
}

// The cleric's choices named by a player: a cloistered cleric of the Protection domain with a healing font, Healing Hands,
// Divine Infusion, Canny Acumen, and Druid Dedication with Basic Druid Spellcasting.
{
 const {createRecommendedDraft}=await import('../src/lib/pf2eBuilderData');
 const {initializeCombatants}=await import('../src/lib/combatEngine');
 const {restrictedSpellSelectionOptions}=await import('../src/lib/rules/integration/restrictedSpellSelection');
 const {clericDomainOptions}=await import('../src/lib/rules/integration/clericDomains');
 const {buildReviewedRestrictedSpellCharacter}=await import('../src/lib/rules/integration/reviewedRestrictedSpellAcquisition');
 const {prepareKnownSpell}=await import('../src/lib/rules/integration/spellbookGreenlight');
 const {buildCastOptions}=await import('../src/lib/spellcasting');
 const {compiledEffectSpellRequest,executeCompiledEffectSpell}=await import('../src/lib/rules/integration/atomicSpellEffect');
 const {withSpellshape}=await import('../src/lib/rules/integration/compiledSpellRequests');
 const {choosePublishedMonsterSave}=await import('../src/lib/rules/integration/publishedMonsterSaveAbilities');
 const {routeNativeDamageRequest}=await import('../src/lib/rules/integration/nativeDamageRequest');
 const {instantiateCreature}=await import('../src/lib/bestiary');
 const build=(o:object={})=>{
  const draft={...createRecommendedDraft('Cleric',4),name:'Ael',ancestryName:'Human',heritageName:'Aiuvarin (Half-Elf)',subclassName:'Cloistered Cleric',selectedFeats:['Healing Hands','Divine Infusion','Canny Acumen (Reflex)'],freeArchetypeFeats:['Druid Dedication','Basic Druid Spellcasting'],...o};
  const font=restrictedSpellSelectionOptions(draft).map(x=>x.selection).find(s=>s.kind==='font'&&s.choice==='heal'&&clericDomainOptions(s.deityId).some(d=>d.domain==='protection'));
  assert.ok(font?.kind==='font');if(font?.kind!=='font')throw Error();
  const made=buildReviewedRestrictedSpellCharacter({...draft,clericDomain:{deityId:font.deityId,domain:'protection'}},font,a=>a);
  assert.ok(made.ok,JSON.stringify(made));if(!made.ok)throw Error();
  return made.sheet;
 };
 const sheet=build(),names=sheet.feats.map(f=>f.name),[own,druid]=sheet.spellcasters;
 for(const name of ['Domain Initiate','Healing Hands','Divine Infusion','Canny Acumen','Druid Dedication','Basic Druid Spellcasting'])assert.ok(names.includes(name),name);
 assert.deepEqual([sheet.focusSpells.map(s=>s.name),sheet.focusPointsMax],[["Protector's Sacrifice"],1]);
 assert.deepEqual([own.fontSpell,own.fontSlots,own.preparedSlots?.[2].filter(s=>s.font).every(s=>s.spellName==='Heal')],['heal',4,true]);
 assert.equal(sheet.saves.reflex,build({selectedFeats:['Healing Hands','Divine Infusion','Fleet']}).saves.reflex+2,'expert in Reflex');
 assert.deepEqual([druid.slotsMax,druid.preparationAccess,druid.preparedCantrips?.length],[{1:1},'tradition',2]);
 const placed=instantiateCreature({compendiumId:'pathfinder-monster-core:4n0nhynklrs2iHUJ',id:'sacrifice-scamp',spawnX:1,spawnY:1});
 const field={...defensiveGeometry.strike.encounter,id:'cleric-field',gridWidth:12,gridHeight:12,terrainTiles:[],pcSpawns:[],flagEffects:[],enemies:[placed]};
 const druidHeal=resolveSpellEntry('Heal',1,'primal',4),ready={...sheet,spellcasters:[own,prepareKnownSpell(druid,druidHeal)!]};
 const cleric={...initializeCombatants([ready],field,[]).find(c=>c.side==='pc')!,x:3,y:2,actionsRemaining:3,reactionAvailable:true,heroPoints:0,conditions:[],currentHp:40} as Combatant;
 const fighter={...hero,id:'warded',sourceCharacterId:'warded',x:2,y:2,currentHp:30,maxHp:100,conditions:[],resistances:[],heroPoints:0,saves:{fortitude:0,reflex:0,will:0}} as Combatant;
 const at=(turnOwnerId:string)=>({...defensiveGeometry.strike,encounter:field,turnOwnerId,nowSeconds:100,defensiveWindows:true,outcomeWindows:true});
 // A Heal from the font: d10s, and Divine Infusion on top of it.
 const heal=buildCastOptions(cleric).find(o=>o.spell.name==='Heal'&&o.key.endsWith('font'))!;
 const cast=(shape:boolean)=>{const plain=compiledEffectSpellRequest('font-heal',{actorId:cleric.id,optionKey:heal.key,rank:2,actionCost:2},fighter.id),r=executeCompiledEffectSpell(initialCombatantSnapshot([cleric,fighter]),shape?withSpellshape(plain,'divine-infusion'):plain,0,at(cleric.id),{next:()=>.99});assert.equal(r.status,'completed',JSON.stringify(r));return r.snapshot.state;};
 assert.equal(cast(false).find(c=>c.id===fighter.id)!.currentHp,30+36,'2d10+16');
 const infused=cast(true);assert.equal(infused.find(c=>c.id===cleric.id)!.actionsRemaining,0);
 assert.deepEqual(infused.find(c=>c.id===fighter.id)!.conditions.filter(c=>c.name==='Divine Infusion').map(c=>[c.value,c.damageType]),[[1,'vitality']]);
 // A druid spell from its own slot.
 const primal=buildCastOptions(cleric).find(o=>o.spell.name==='Heal'&&o.casterIndex===1)!;assert.equal(primal.usable,true);
 const spent=executeCompiledEffectSpell(initialCombatantSnapshot([cleric,fighter]),compiledEffectSpellRequest('druid',{actorId:cleric.id,optionKey:primal.key,rank:1,actionCost:2},fighter.id),0,at(cleric.id),{next:()=>.99});
 assert.equal(spent.status,'completed',JSON.stringify(spent));assert.equal(spent.snapshot.state.find(c=>c.id===fighter.id)!.currentHp,48,'1d10+8');
 assert.equal(buildCastOptions(spent.snapshot.state.find(c=>c.id===cleric.id)!).find(o=>o.casterIndex===1&&o.spell.name==='Heal')?.usable??false,false);
 // Protector's Sacrifice from the domain answers a Strike, and also an ability that calls for a save.
 const foe={...attackerFixture,x:1,y:2,weapons:[{...bladeFixture,attackBonus:15}]};
 const hit=dispatchCombatAction(initialCombatantSnapshot([foe,fighter,cleric]),strikeRequest('sword',foe.id,fighter.id,bladeFixture.id),0,{...defensiveGeometry,encounter:field,strike:at(foe.id)},{next:()=>.6});
 assert.equal(pendingCombatPrompt(hit.snapshot)?.choices[0]?.actionId,'spells:rQYob0QMJ0I1U2sU');
 const scamp={...initializeCombatants([],field,[]).find(a=>a.side==='enemy')!,x:1,y:1,actionsRemaining:3,attacksThisTurn:0} as Combatant,g=at(scamp.id);
 const breath=(state:Combatant[],take:boolean)=>{
  const start=initialCombatantSnapshot(state),request=choosePublishedMonsterSave(start,scamp.id,'breath',g)!;assert.ok(request);
  let r=routeNativeDamageRequest(start,request,g,{next:()=>.4}),offers=0;
  for(let n=0;r?.route.kind==='native'&&r.route.result.status==='pending'&&n<9;n++){const s=r.route.result.snapshot,p=pendingCombatPrompt(s)!,c=p.choices.find(c=>c.actionId==='spells:rQYob0QMJ0I1U2sU');offers+=c?1:0;r=routeNativeDamageRequest(s,request,g,{next:()=>.4},combatPromptDecision(p,take&&c?c.id:null));}
  assert.ok(r?.route.kind==='native'&&r.route.result.status==='completed',JSON.stringify(r));if(r?.route.kind!=='native')throw Error();
  const get=(id:string)=>r!.route.kind==='native'?r!.route.result.snapshot.state.find(c=>c.id===id)!:undefined!;return {offers,fighter:get(fighter.id),cleric:get(cleric.id)};
 };
 // Only the fighter stands in the breath.
 const far={...cleric,x:2,y:7},no=breath([scamp,fighter,far],false),yes=breath([scamp,fighter,far],true);
 assert.equal(no.offers,1);assert.equal(no.cleric.focusPointsCurrent,1);
 assert.equal(yes.fighter.currentHp-no.fighter.currentHp,6,'3 for each rank');assert.equal(no.cleric.currentHp-yes.cleric.currentHp,6);
 assert.deepEqual([yes.cleric.focusPointsCurrent,yes.cleric.reactionAvailable],[0,false]);
 assert.equal(breath([scamp,fighter,{...far,focusPointsCurrent:0}],true).offers,0);
 console.log('A cleric with the named choices plays each of them.');
}
