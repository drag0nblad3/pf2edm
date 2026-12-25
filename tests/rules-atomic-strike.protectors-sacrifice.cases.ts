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
 // Syncretism and Expanded Domain Initiate, chosen while building: a second deity's domain and one of the deity's alternates.
 {
  const {domainFeatOptions}=await import('../src/lib/rules/spellcasting/domainFeats');
  const {lookupCompendiumFeat}=await import('../src/lib/pf2eRulesCompendium');
  const selectedFeats=['Syncretism','Expanded Domain Initiate','Canny Acumen (Reflex)'],open=build({selectedFeats});
  assert.ok(selectedFeats.slice(0,2).every(n=>open.feats.some(f=>f.name===n&&f.slot)));assert.equal(open.focusPointsMax,1,'nothing is chosen for the player');
  const labels=(name:string)=>domainFeatOptions({...open,feats:open.feats.filter(f=>f.name!==name)},lookupCompendiumFeat(name)!).map(o=>o.label);
  const second=labels('Syncretism').find(l=>l.startsWith('Fire: '))!,alternate=labels('Expanded Domain Initiate')[0];
  assert.match(second,/^Fire: Fire Ray \(.+\)$/);assert.ok(alternate);assert.equal(labels('Syncretism').some(l=>l.startsWith('Protection')),false);
  const both=build({selectedFeats,dedicationChoices:{Syncretism:{option:second},'Expanded Domain Initiate':{option:alternate}}});
  assert.deepEqual([both.focusSpells.length,both.focusPointsMax,both.feats.find(f=>f.name==='Syncretism')!.extra],[3,3,second]);
  assert.ok(both.focusSpells.some(s=>s.name==='Fire Ray')&&both.focusSpells.every(s=>s.isFocus));
  assert.equal(build({selectedFeats,dedicationChoices:{Syncretism:{option:'Fire: Made Up'}}}).focusPointsMax,1);
  assert.deepEqual(domainFeatOptions({...open,subclass:'Warpriest'},lookupCompendiumFeat('Syncretism')!),[]);
 }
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

// The sacrifice comes after a Shield Block of the same hit, before the target's own last defence, inside an activity, and while something else regenerates.
{
 const {blocker}=await import('./rules-atomic-strike.core-reactions-checkpoints.cases');
 const saver:Combatant={...hero,id:'saver',sourceCharacterId:'saver',name:'Saver',x:2,y:1,level:4,currentHp:100,maxHp:100,focusPointsMax:1,focusPointsCurrent:1,feats:[],focusSpells:[resolveSpellEntry("Protector's Sacrifice",1,'divine',4,true)]};
 const foe={...attackerFixture,x:1,y:0,weapons:[{...bladeFixture,attackBonus:15}]} as Combatant;
 const play=(state:Combatant[],request:ReturnType<typeof strikeRequest>,take:readonly string[],regeneration?:object,encounter=defensiveGeometry.strike.encounter)=>{
  const strike={...defensiveGeometry.strike,encounter,outcomeWindows:true,turnOwnerId:request.actorId,...(regeneration?{regeneration}:{})} as typeof defensiveGeometry.strike,geom={...defensiveGeometry,encounter,strike},seen:string[]=[];
  let s=dispatchCombatAction(initialCombatantSnapshot(state),request,0,geom,{next:()=>.6});
  for(let n=0;s.snapshot.pending&&n<9;n++){const p=pendingCombatPrompt(s.snapshot)!;seen.push(...p.choices.map(c=>c.actionId));const c=p.choices.find(c=>take.some(t=>c.actionId.includes(t)));s=resumeCombatAction(JSON.parse(JSON.stringify(s.snapshot)),combatPromptDecision(p,c?.id??null),s.snapshot.revision,geom,{next:()=>.6});}
  assert.ok(s.route.route==='resolver'&&s.route.result.status==='completed',JSON.stringify([request.actionId,seen,s.route.route==='resolver'&&'issues' in s.route.result?s.route.result.issues:s.route.route]));
  return {seen,hp:(id:string)=>s.snapshot.state.find(c=>c.id===id)!.currentHp,state:s.snapshot.state};
 };
 const SACRIFICE='rQYob0QMJ0I1U2sU',count=(seen:readonly string[])=>seen.filter(a=>a.includes(SACRIFICE)).length;
 // Shield Block, then the sacrifice takes from what is left.
 const guarded:Combatant={...blocker,x:1,y:1,conditions:[{name:'Shield Raised'}],reactionAvailable:true},sword=strikeRequest('blocked',foe.id,guarded.id,bladeFixture.id);
 const heavy={...foe,weapons:[{...bladeFixture,attackBonus:25,damageBonus:10}]} as Combatant;
 const block=play([heavy,guarded,saver],sword,['block','shield']),both=play([heavy,guarded,saver],sword,['block','shield',SACRIFICE]);
 assert.equal(count(both.seen),1,JSON.stringify(both.seen));
 assert.equal(both.hp(guarded.id)-block.hp(guarded.id),saver.currentHp-both.hp(saver.id));assert.equal(both.hp(guarded.id)-block.hp(guarded.id),6);
 // A blow that would drop an orc: with the sacrifice there is nothing left to be ferocious about.
 const orc:Combatant={...hero,id:'comb-pc-orc',sourceCharacterId:'orc',x:1,y:1,currentHp:0,maxHp:60,playerAncestry:'Orc',playerHeritage:'Hold-Scarred Orc',feats:[{...classifyImportedFeat('Orc Ferocity','Ancestry',1),slot:'Ancestry Feat 1'}]};
 const taken=100-play([foe,{...orc,currentHp:100,maxHp:100},saver],strikeRequest('orc',foe.id,orc.id,bladeFixture.id),[]).hp(orc.id);
 const kept=play([foe,{...orc,currentHp:taken},saver],strikeRequest('orc',foe.id,orc.id,bladeFixture.id),[SACRIFICE]);
 assert.equal(kept.seen.some(a=>a.includes('ferocity')),false);assert.equal(kept.hp(orc.id),Math.min(6,taken));
 const last=play([foe,{...orc,currentHp:taken},saver],strikeRequest('orc',foe.id,orc.id,bladeFixture.id),['ferocity']);
 assert.equal(count(last.seen),1);assert.equal(last.hp(orc.id),1,JSON.stringify(last.seen));
 // A series of enemy Strikes: each hit is its own offer, and the cleric has one reaction.
 const {instantiateCreature}=await import('../src/lib/bestiary');
 const {initializeCombatants}=await import('../src/lib/combatEngine');
 const {publishedStrikeSeriesRequest}=await import('../src/lib/rules/integration/publishedStrikeSeries');
 const {choosePublishedStrikeSeries}=await import('../src/lib/rules/integration/publishedStrikeSeries');
 const plainAlly:Combatant={...hero,x:1,y:1,currentHp:100,maxHp:100,heroPoints:0};
 const beast=instantiateCreature({compendiumId:'pathfinder-monster-core:vRAdYovWcy2euwuL',id:'series-beast',spawnX:2,spawnY:2}),den={...defensiveGeometry.strike.encounter,gridWidth:12,gridHeight:12,enemies:[beast],terrainTiles:[],pcSpawns:[],flagEffects:[]};
 const brute={...initializeCombatants([],den,[]).find(c=>c.side==='enemy')!,reactionAvailable:false} as Combatant,pack=[0,1].map(i=>({...plainAlly,id:'pack-'+i,x:brute.x-1+i,y:brute.y-1,ac:8,currentHp:300,maxHp:300})) as Combatant[],near={...saver,x:brute.x+4,y:brute.y};
 const pick=choosePublishedStrikeSeries(brute,[brute,...pack,near],{...defensiveGeometry.strike,encounter:den,turnOwnerId:brute.id,outcomeWindows:true})!;assert.ok(pick);
 const series=play([brute,...pack,near],publishedStrikeSeriesRequest('series',brute.id,pick),[SACRIFICE],undefined,den);
 assert.equal(count(series.seen),1,'one reaction');assert.equal(series.hp(saver.id),94);
 // A regenerating creature on the board does not take the choice away.
 const troll={...foe,id:'troll',x:5,y:5} as Combatant,grant={recipientId:troll.id,sourceId:'fixture:troll',amount:5,deactivationTypes:['fire'],activation:'active' as const};
 const beside=play([foe,plainAlly,saver,troll],strikeRequest('beside',foe.id,plainAlly.id,bladeFixture.id),[SACRIFICE],{encounterId:'troll-field',grants:[grant],recipientTurnIndices:new Map([[troll.id,0]])},{...defensiveGeometry.strike.encounter,id:'troll-field'});
 assert.equal(count(beside.seen),1);assert.equal(beside.hp(saver.id),94);
}
