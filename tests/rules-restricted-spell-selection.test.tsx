import assert from 'node:assert/strict';
import {renderToStaticMarkup} from 'react-dom/server';
import {RestrictedSpellSelectionPanel} from '../src/components/RestrictedSpellSelectionPanel';
import {createRecommendedDraft} from '../src/lib/pf2eBuilderData';
import {restrictedSpellFailureMessage,restrictedSpellSelectionOptions,restrictedSpellSelectionScope,resolveRestrictedSpellSelection} from '../src/lib/rules/integration/restrictedSpellSelection';
import {createRestrictedSpellRosterMember} from '../src/lib/rules/integration/restrictedSpellJournal';

const wizard=createRecommendedDraft('Wizard',1),cleric=createRecommendedDraft('Cleric',1);
const options=restrictedSpellSelectionOptions(wizard);
assert.equal(options.length,1);
assert.equal(options[0].label,wizard.subclassName);
assert.equal(resolveRestrictedSpellSelection(wizard,undefined),undefined);
const token={scope:restrictedSpellSelectionScope(wizard),key:options[0].key};
const pick=resolveRestrictedSpellSelection(wizard,token);
assert.ok(pick&&pick.kind==='curriculum');
assert.equal(resolveRestrictedSpellSelection({...wizard,level:2},token),undefined);
assert.equal(resolveRestrictedSpellSelection({...wizard,subclassName:'School of Ars Grammatica'},token),undefined);
assert.equal(resolveRestrictedSpellSelection(cleric,token),undefined);
assert.equal(resolveRestrictedSpellSelection(wizard,{...token,key:'forged'}),undefined);
assert.equal(restrictedSpellSelectionOptions({...wizard,subclassName:'School of Unified Magical Theory'}).length,0);
assert.equal(restrictedSpellSelectionOptions({...wizard,level:6}).length,1);
assert.equal(restrictedSpellSelectionOptions({...wizard,level:20}).length,1);
assert.equal(restrictedSpellSelectionOptions({...wizard,level:21}).length,0);
assert.equal(restrictedSpellSelectionOptions(createRecommendedDraft('Fighter',1)).length,0);
const font=restrictedSpellSelectionOptions(cleric);
assert.ok(font.length>29,'every pinned deity with a catalogued favored weapon');
assert.equal(new Set(font.map(o=>o.key)).size,font.length);
for(const label of ['Asmodeus — Harm','Nethys — Harm','Nethys — Heal','Sarenrae — Heal','Iomedae — Heal','Pharasma — Heal','Urgathoa — Harm'])assert.ok(font.some(o=>o.label===label),label);
assert.equal(font.some(o=>o.label==='Iomedae — Harm'),false,'only the deity font');
const blank=renderToStaticMarkup(<RestrictedSpellSelectionPanel draft={wizard} onChange={()=>{}}/>);
assert.match(blank,/None \(no curriculum spells\)/);
assert.match(blank,/value="" selected=""/);
const chosen=renderToStaticMarkup(<RestrictedSpellSelectionPanel draft={wizard} value={token} onChange={()=>{}}/>);
assert.match(chosen,/One restricted prepared slot/);
assert.doesNotMatch(chosen,/approval|review/i);
const stale=renderToStaticMarkup(<RestrictedSpellSelectionPanel draft={{...wizard,level:2}} value={token} onChange={()=>{}}/>);
assert.match(stale,/value="" selected=""/);
assert.doesNotMatch(stale,/One restricted prepared slot/);
assert.equal(renderToStaticMarkup(<RestrictedSpellSelectionPanel draft={createRecommendedDraft('Fighter',1)} onChange={()=>{}}/>),'');
const campaign={id:'selection-fixture',roster:[] as import('../src/types/pf2e').CharacterSheet[]};
assert.equal(createRestrictedSpellRosterMember(campaign,wizard,pick,()=>undefined).ok,false);
// Failure messages name the choice that caused them.
for(const [label,reason,expected] of [['Nethys — Heal','cleric-deity-mismatch',/Cleric with Nethys — Heal: your starting weapons/],['Shelyn — Heal','invalid-cleric-deity-benefits',/Shelyn — Heal: choose the deity skill/]] as const)
 assert.match(restrictedSpellFailureMessage(cleric,font.find(o=>o.label===label)!.selection,reason),expected);
assert.ok(createRestrictedSpellRosterMember(campaign,wizard,pick,a=>a).ok);

import {buildCharacterSheetFromDraft} from '../src/lib/pf2eBuilderData';
import {clericDomainOptions} from '../src/lib/rules/integration/clericDomains';
import {publishedDeityGrantEligible,publishedDeityValueChoices,publishedValueChoices} from '../src/lib/rules/imports/ownedValueChoices';
import {publishedFontChoices} from '../src/lib/rules/integration/fontChoice';
import deityInventory from '../src/data/compendium/owned-rule-inventory.json';
const cloistered={...cleric,subclassName:'Cloistered Cleric',selectedFeats:[]};
assert.equal(buildCharacterSheetFromDraft(cleric).focusSpells.length,0);
assert.equal(buildCharacterSheetFromDraft(cloistered).focusSpells.length,0);
const sarenrae=restrictedSpellSelectionOptions(cloistered).find(o=>o.label==='Sarenrae — Heal')!.selection;
assert.ok(sarenrae.kind==='font');
if(sarenrae.kind!=='font')throw Error('Expected Font');
const domain={deityId:sarenrae.deityId,domain:'fire'};
assert.deepEqual(clericDomainOptions(sarenrae.deityId).map(o=>o.domain),['fire','healing','sun','truth']);
const chosenDomain=createRestrictedSpellRosterMember(campaign,{...cloistered,clericDomain:domain},sarenrae,a=>a);
assert.ok(chosenDomain.ok);
assert.equal(chosenDomain.character.focusSpells[0].name,'Fire Ray');
assert.equal(chosenDomain.character.focusPointsMax,1);
assert.equal(chosenDomain.character.focusPointsCurrent,1);
// All pinned deity choices retain their exact eligibility through the same
// source predicate reader; neither missing context nor a forged grant opens options.
for(const deity of deityInventory.deities){
 assert.deepEqual([...publishedFontChoices(deity.id)].sort(),[...deity.font].sort(),deity.name);
 for(const source of ['class-features:DutW12WMFPHBoLTH','class-features:ehL7mnkqxN5wIkgu']){
  assert.equal(publishedDeityGrantEligible(source,deity.id),true,deity.name);
  assert.deepEqual([...(publishedDeityValueChoices(source,{rollOption:'sanctification'},deity.id)??[])].sort(),deity.sanctification.map(s=>s.toLowerCase()).sort(),deity.name);
 }
 assert.deepEqual(publishedDeityValueChoices('feats:hT4INKGtly4QY8KN',{flag:'domainInitiate'},deity.id),deity.domains);
 assert.deepEqual(publishedDeityValueChoices('feats:FXKIALDXAzEBfj5A',{flag:'deitysDomain'},deity.id),deity.domains);
}
assert.deepEqual(publishedFontChoices('forged-deity'),[]);
assert.equal(publishedDeityGrantEligible('class-features:gblTFUOgolqFS9v4',sarenrae.deityId),false);
assert.equal(publishedValueChoices('class-features:gblTFUOgolqFS9v4',{flag:'divineFont'},{options:{}}),undefined);
assert.equal(publishedValueChoices('class-features:DutW12WMFPHBoLTH',{rollOption:'sanctification'},{options:{}}),undefined,'unknown negation cannot admit an option');
assert.equal(publishedDeityValueChoices('feats:hT4INKGtly4QY8KN',{flag:'wrongChoice'},sarenrae.deityId),undefined);
assert.deepEqual(publishedDeityValueChoices('feats:hT4INKGtly4QY8KN',{flag:'domainInitiate'},sarenrae.deityId,['fire','might']),['fire','might'],'the native owner supplies acquired primary domains');
assert.equal(createRestrictedSpellRosterMember(campaign,{...cleric,selectedFeats:[],clericDomain:domain},sarenrae,a=>a).ok,false);
assert.equal(createRestrictedSpellRosterMember(campaign,{...cloistered,clericDomain:{...domain,domain:'magic'}},sarenrae,a=>a).ok,false);
assert.equal(createRestrictedSpellRosterMember(campaign,{...cloistered,clericDomain:{...domain,deityId:'forged'}},sarenrae,a=>a).ok,false);

// A newly supported deity: Iomedae (domains, deity spells, skill, weapon, Holy).
{
 const {clericDeitySpells,clericDeityBenefits}=await import('../src/lib/rules/integration/clericDomains');
 const iomedae=restrictedSpellSelectionOptions(cloistered).find(o=>o.label==='Iomedae — Heal')!.selection;
 if(iomedae.kind!=='font')throw Error('Expected Font');
 assert.deepEqual(clericDomainOptions(iomedae.deityId).map(o=>o.domain),['confidence','might','truth','zeal']);
 assert.deepEqual(clericDeitySpells(iomedae.deityId).map(s=>s.name+':'+s.rank),['Sure Strike:1','Enlarge:2','Fire Shield:4']);
 assert.deepEqual(clericDeityBenefits(iomedae.deityId),{name:'Iomedae',skill:'intimidation',skills:['intimidation'],weaponId:'longsword',weaponIds:['longsword'],natural:[],sanctification:['Holy'],required:true});
 const made=createRestrictedSpellRosterMember(campaign,{...cloistered,clericDomain:{deityId:iomedae.deityId,domain:'might'}},iomedae,a=>a);
 assert.ok(made.ok,JSON.stringify(made));
 if(made.ok){
  assert.equal(made.character.focusSpells[0].name,'Athletic Rush');
  assert.equal(made.character.sanctification,'Holy');
  assert.equal(made.character.skills.intimidation.profRank>=2,true);
  assert.ok(made.character.spellcasters[0].spells.some(s=>s.name==='Sure Strike'));
 }
 // Shelyn: choose Crafting or Performance; Zon-Kuthon: favored spiked chain.
 const shelyn=restrictedSpellSelectionOptions(cloistered).find(o=>o.label==='Shelyn — Heal')!.selection;
 if(shelyn.kind!=='font')throw Error('Expected Font');
 assert.deepEqual(clericDeityBenefits(shelyn.deityId)?.skills,['crafting','performance']);
 const noSkill=createRestrictedSpellRosterMember(campaign,{...cloistered,clericDomain:undefined},shelyn,a=>a);
 assert.equal(noSkill.ok,false,'a two-skill deity needs the skill choice');
 const performer=createRestrictedSpellRosterMember(campaign,{...cloistered,clericSanctification:{deityId:shelyn.deityId,choice:'None',skill:'performance'}},shelyn,a=>a);
 assert.ok(performer.ok&&performer.character.skills.performance.profRank>=2);
 assert.equal(createRestrictedSpellRosterMember(campaign,{...cloistered,clericSanctification:{deityId:shelyn.deityId,choice:'None',skill:'athletics'}},shelyn,a=>a).ok,false);
 const zon=restrictedSpellSelectionOptions(cloistered).find(o=>o.label==='Zon-Kuthon — Harm')!.selection;
 if(zon.kind!=='font')throw Error('Expected Font');
 assert.equal(clericDeityBenefits(zon.deityId)?.weaponId,'spiked_chain');
 const zonCleric=createRestrictedSpellRosterMember(campaign,{...cloistered,clericSanctification:{deityId:zon.deityId,choice:'Unholy'}},zon,a=>a);
 assert.ok(zonCleric.ok&&zonCleric.character.sanctification==='Unholy'&&zonCleric.character.specials.includes('Favored Weapon: Spiked Chain'),JSON.stringify(zonCleric.ok||zonCleric));
 console.log('Cleric deities: named fonts, domains, deity spells and benefits.');
}

// Any cleric, any offered deity and font: not only the premade party's god.
{
 const failed:string[]=[];
 for(const level of [1,5])for(const option of restrictedSpellSelectionOptions({...cloistered,level})){
  if(option.selection.kind!=='font')throw Error('Expected Font');
  const {deityId}=option.selection;
  const {clericDeityBenefits}=await import('../src/lib/rules/integration/clericDomains');
  const benefits=clericDeityBenefits(deityId)!,domain=clericDomainOptions(deityId)[0]?.domain;
  const made=createRestrictedSpellRosterMember(campaign,{...cloistered,level,clericDomain:domain?{deityId,domain}:undefined,
   clericSanctification:{deityId,choice:benefits.required?benefits.sanctification[0]:'None',skill:benefits.skill}},option.selection,a=>a);
  if(!made.ok||!made.character.specials.includes('Deity: '+benefits.name))failed.push(level+' '+option.label);
 }
 assert.deepEqual(failed,[]);
}

import {approvedClericPreparation} from '../src/lib/rules/integration/clericDomains';
import {editPreparedSlot} from '../src/lib/rules/integration/curriculumResources';
import {restrictedSpellSessionAuthority} from '../src/lib/rules/integration/restrictedSpellSession';
assert.ok(chosenDomain.ok);
const sarenraeSheet=chosenDomain.character;
const sarenraeProfile=sarenraeSheet.spellcasters[0];
assert.ok(sarenraeProfile.spells.some(s=>s.name==='Breathe Fire'&&s.rank===1));
assert.ok(approvedClericPreparation(sarenraeProfile,'Breathe Fire',1));
assert.ok(approvedClericPreparation(sarenraeProfile,'Bless',1));
assert.equal(approvedClericPreparation(sarenraeProfile,'Force Barrage',1),false);
assert.equal(approvedClericPreparation(sarenraeProfile,'Fireball',1),false);
assert.equal(approvedClericPreparation(sarenraeProfile,'Fire Ray',1),false);
assert.equal(editPreparedSlot(sarenraeProfile,1,0,'Force Barrage'),sarenraeProfile);
const edited=editPreparedSlot(sarenraeProfile,1,0,'Breathe Fire');
assert.equal(edited.preparedSlots?.[1][0].spellName,'Breathe Fire');
assert.ok(restrictedSpellSessionAuthority(chosenDomain.state,[{...sarenraeSheet,spellcasters:[edited]}]).ok);
const nethys=restrictedSpellSelectionOptions(cleric).find(o=>o.label==='Nethys — Heal')!.selection;
const nethysMember=createRestrictedSpellRosterMember(campaign,cleric,nethys,a=>a);
assert.ok(nethysMember.ok);
const nethysProfile=nethysMember.character.spellcasters[0];
assert.ok(approvedClericPreparation(nethysProfile,'Force Barrage',1));
assert.equal(approvedClericPreparation(nethysProfile,'Embed Message',2),false);
assert.ok(nethysProfile.spells.some(s=>s.name==='Embed Message'&&s.rank===2));

const sarenraeHoly=createRestrictedSpellRosterMember(campaign,{...cloistered,primaryWeaponId:'scimitar',clericSanctification:{deityId:sarenrae.deityId,choice:'Holy'}},sarenrae,a=>a);
assert.ok(sarenraeHoly.ok);
assert.equal(sarenraeHoly.character.sanctification,'Holy');
assert.ok(sarenraeHoly.character.skills.medicine.profRank>=2);
const baseScimitar=buildCharacterSheetFromDraft({...cloistered,primaryWeaponId:'scimitar'}).weapons[0];
assert.equal(sarenraeHoly.character.weapons[0].attackBonus,baseScimitar.attackBonus+3);
assert.equal(createRestrictedSpellRosterMember(campaign,{...cloistered,clericSanctification:{deityId:sarenrae.deityId,choice:'Unholy'}},sarenrae,a=>a).ok,false);
const asmodeus=restrictedSpellSelectionOptions(cleric).find(o=>o.label==='Asmodeus — Harm')!.selection;
assert.ok(asmodeus.kind==='font');
if(asmodeus.kind!=='font')throw Error('Expected Font');
const asmodeusMember=createRestrictedSpellRosterMember(campaign,{...cleric,primaryWeaponId:'mace',secondaryWeaponId:'dagger',selectedFeats:[]},asmodeus,a=>a);
assert.ok(asmodeusMember.ok);
assert.equal(asmodeusMember.character.sanctification,'Unholy');
assert.ok(asmodeusMember.character.skills.deception.profRank>=2);
assert.equal(asmodeusMember.character.weapons[0].damageDie,8);
assert.equal(asmodeusMember.character.weapons[1].damageDie,4);
assert.ok(asmodeusMember.character.feats.some(f=>f.name==='Deadly Simplicity'&&f.slot==='Subclass grant'));
assert.equal(createRestrictedSpellRosterMember(campaign,{...cleric,clericSanctification:{deityId:asmodeus.deityId,choice:'None'}},asmodeus,a=>a).ok,false);
assert.equal(createRestrictedSpellRosterMember(campaign,{...cleric,clericSanctification:{deityId:sarenrae.deityId,choice:'Holy'}},asmodeus,a=>a).ok,false);
assert.ok(nethysMember.character.skills.arcana.profRank>=2);

import {applyPf2eLevelUp} from '../src/lib/campaignEngine';
const war2={...createRecommendedDraft('Cleric',2),selectedFeats:[],primaryWeaponId:'scimitar',secondaryWeaponId:'longsword'};
const war2Pick=restrictedSpellSelectionOptions(war2).find(o=>o.label==='Sarenrae — Heal')!.selection;
const war2Member=createRestrictedSpellRosterMember(campaign,war2,war2Pick,a=>a);
assert.ok(war2Member.ok);
const war2Sheet=war2Member.character,war3Sheet=applyPf2eLevelUp(war2Sheet);
assert.equal(war3Sheet.weapons[0].attackBonus-war2Sheet.weapons[0].attackBonus,1);
assert.equal(war3Sheet.weapons[1].attackBonus-war2Sheet.weapons[1].attackBonus,5);
assert.equal(war3Sheet.saves.fortitude-war2Sheet.saves.fortitude,1);
const cloister2={...war2,subclassName:'Cloistered Cleric'};
const cloister2Member=createRestrictedSpellRosterMember(campaign,cloister2,war2Pick,a=>a);
assert.ok(cloister2Member.ok);
const cloister2Sheet=cloister2Member.character,cloister3Sheet=applyPf2eLevelUp(cloister2Sheet);
assert.equal(cloister3Sheet.saves.fortitude-cloister2Sheet.saves.fortitude,3);
assert.equal(cloister3Sheet.weapons[0].attackBonus-cloister2Sheet.weapons[0].attackBonus,1);
assert.equal(cloister3Sheet.weapons[1].attackBonus-cloister2Sheet.weapons[1].attackBonus,0);

const heavyWar={...createRecommendedDraft('Cleric',2),selectedFeats:[],armorId:'full_plate'};
const untrainedHeavy=buildCharacterSheetFromDraft(heavyWar);
const trainedHeavy=buildCharacterSheetFromDraft({...heavyWar,selectedFeats:["Warpriest's Armor"]});
assert.equal(trainedHeavy.ac-untrainedHeavy.ac,4);
const heavyCloister={...heavyWar,subclassName:'Cloistered Cleric'};
assert.equal(buildCharacterSheetFromDraft({...heavyCloister,selectedFeats:["Warpriest's Armor"]}).ac,buildCharacterSheetFromDraft(heavyCloister).ac);
const invalidDeadly=createRestrictedSpellRosterMember(campaign,{...war2,selectedFeats:['Deadly Simplicity']},war2Pick,a=>a);
assert.ok(invalidDeadly.ok);
assert.equal(invalidDeadly.character.weapons[0].damageDie,6);

// An uncommon favored weapon opens only for its own deity's cleric.
{
 const {strikeWeaponTraitIssue}=await import('../src/lib/rules/integration/strikeWeaponCapability');
 const {WEAPON_CATALOG}=await import('../src/data/characterBuilder/equipment');
 const {championStartingWeaponAllowed,CHAMPION_DEITIES,catalogWeaponId}=await import('../src/lib/rules/progression/championDeity');
 const gated=WEAPON_CATALOG.filter(w=>w.favoredOnly);
 // Common favored weapons are open to everyone and must still Strike.
 for(const id of ['gauntlet','spiked-gauntlet','sword-cane','frying-pan']){
  const open=buildCharacterSheetFromDraft({...createRecommendedDraft('Fighter',1),primaryWeaponId:id});
  const attack=open.weapons.find(w=>w.id==='wpn-b-'+id)!;
  assert.ok(attack,id);
  assert.equal(strikeWeaponTraitIssue({side:'pc',weapons:open.weapons,feats:open.feats,level:1} as unknown as Parameters<typeof strikeWeaponTraitIssue>[0],attack,{} as Parameters<typeof strikeWeaponTraitIssue>[2]),undefined,id);
 }
 assert.ok(gated.length>5);
 let made=0;
 for(const weapon of gated){
  const god=CHAMPION_DEITIES.find(d=>d.weapons.some(s=>catalogWeaponId(s)===weapon.id)&&restrictedSpellSelectionOptions(cloistered).some(o=>o.selection.kind==='font'&&o.selection.deityId===d.id));
  if(!god)continue;
  const pick=restrictedSpellSelectionOptions(cloistered).find(o=>o.selection.kind==='font'&&o.selection.deityId===god.id)!.selection;
  const draft={...cloistered,clericDeityId:god.id,primaryWeaponId:weapon.id,clericDomain:undefined,
   clericSanctification:{deityId:god.id,choice:god.sanctification.includes('None')?'None' as const:god.sanctification[0],skill:god.skills[0]}};
  assert.equal(championStartingWeaponAllowed(cloistered,weapon.id),false,weapon.id);
  assert.ok(!buildCharacterSheetFromDraft({...cloistered,primaryWeaponId:weapon.id}).weapons.some(w=>w.id==='wpn-b-'+weapon.id),weapon.id);
  const result=createRestrictedSpellRosterMember(campaign,draft,pick,a=>a);
  assert.ok(result.ok,weapon.id+' '+JSON.stringify(result));
  if(result.ok){
   const owned=result.character.weapons.find(w=>w.id==='wpn-b-'+weapon.id);
   assert.ok(owned&&owned.attackBonus>=result.character.level+2,'favored weapon training: '+weapon.id);
   const holder={id:'holder',side:'pc',weapons:[owned],conditions:[],heldWeaponHands:{[owned.id]:owned.handsRequired},shieldHeld:false} as unknown as Parameters<typeof strikeWeaponTraitIssue>[0];
   assert.equal(strikeWeaponTraitIssue(holder,owned,{enemies:[]} as unknown as Parameters<typeof strikeWeaponTraitIssue>[2]),undefined,weapon.id);
  }
  made++;
 }
 assert.ok(made>5);
 assert.equal(createRestrictedSpellRosterMember(campaign,{...cloistered,clericDeityId:'deities:forged'},sarenrae,a=>a).ok,false);
}

// Every domain of every offered deity yields its own focus spell.
{
 const {CHAMPION_DEITIES}=await import('../src/lib/rules/progression/championDeity');
 const missing=new Set<string>(),failed:string[]=[],done=new Set<string>();
 for(const option of restrictedSpellSelectionOptions(cloistered)){
  if(option.selection.kind!=='font')continue;
  const {deityId}=option.selection,god=CHAMPION_DEITIES.find(d=>d.id===deityId)!;
  const offered=clericDomainOptions(deityId).map(o=>o.domain);
  for(const domain of god.domains){
   if(!offered.includes(domain)){missing.add(domain);continue;}
   if(done.has(domain))continue;
   const made=createRestrictedSpellRosterMember(campaign,{...cloistered,clericDomain:{deityId,domain},
    clericSanctification:{deityId,choice:god.sanctification.includes('None')?'None':god.sanctification[0] as 'Holy'|'Unholy',skill:god.skills[0]}},option.selection,a=>a);
   if(!made.ok||made.character.focusSpells.length!==1)failed.push(domain);
   done.add(domain);
  }
 }
 assert.deepEqual(failed,[]);
 assert.deepEqual([...missing],[]);
 assert.ok(done.size>=60,String(done.size));
}

// Every listed favored weapon is trained, and a natural favored attack needs no catalog item.
{
 const {clericDeityBenefits}=await import('../src/lib/rules/integration/clericDomains');
 const {CHAMPION_DEITIES,catalogWeaponId}=await import('../src/lib/rules/progression/championDeity');
 const options=restrictedSpellSelectionOptions(cloistered);
 for(const name of ['Apsu','Ravithra']){
  const god=CHAMPION_DEITIES.find(d=>d.name===name)!;
  assert.ok(god,name);
  const benefits=clericDeityBenefits(god.id)!;
  assert.equal(benefits.natural.length,1,name);
  assert.ok(options.some(o=>o.selection.kind==='font'&&o.selection.deityId===god.id),name);
 }
 const multi=CHAMPION_DEITIES.find(d=>d.weapons.filter(s=>catalogWeaponId(s)).length>1&&options.some(o=>o.selection.kind==='font'&&o.selection.deityId===d.id))!;
 const ids=clericDeityBenefits(multi.id)!.weaponIds;
 const pick=options.find(o=>o.selection.kind==='font'&&o.selection.deityId===multi.id)!.selection;
 for(const id of ids){
  const made=createRestrictedSpellRosterMember(campaign,{...cloistered,clericDeityId:multi.id,primaryWeaponId:id,clericDomain:undefined,
   clericSanctification:{deityId:multi.id,choice:multi.sanctification.includes('None')?'None':multi.sanctification[0] as 'Holy'|'Unholy',skill:multi.skills[0]}},pick,a=>a);
  assert.ok(made.ok,multi.name+' '+id+' '+JSON.stringify(made));
  const attack=made.ok?made.character.weapons.find(w=>w.id==='wpn-b-'+id):undefined;
  assert.ok(attack&&attack.attackBonus>=3,multi.name+' '+id);
 }
}
