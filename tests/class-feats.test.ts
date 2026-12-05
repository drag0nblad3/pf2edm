import assert from 'node:assert/strict';
import { checkFeatEligibility, featKind, isRepeatableFeat, type CharacterFilterContext } from '../src/lib/rulesFilter';
import { listCompendiumFeats, lookupCompendiumFeat, type CompendiumFeat } from '../src/lib/pf2eRulesCompendium';
import { buildCharacterSheetFromDraft, createRecommendedDraft } from '../src/lib/pf2eBuilderData';
import { classifyImportedFeat } from '../src/lib/pf2eCompendium';

const ctx: CharacterFilterContext = {
  level: 4, className: 'Fighter', ancestry: 'Human', heritage: 'Versatile Heritage',
  owned: new Set(['power attack']), skills: { athletics: 2, arcana: 4 },
  lores: [{name: 'shipbuilding lore', rank: 2}], attributes: {str: 4},
  hasFocusPool: false, hasSpellSlots: false,
};
const feat = (pre?: string, extra: Partial<CompendiumFeat> = {}): CompendiumFeat => ({
  n: 'Audit fixture', l: 2, c: 'class', a: 'p', t: ['fighter'], d: '', src: 'Test', rm: 1, pre, ...extra,
});
assert.equal(checkFeatEligibility(feat('trained in Athletics and Arcana'), ctx).status, 'ok');
assert.equal(checkFeatEligibility(feat('expert in Athletics and Arcana'), ctx).status, 'blocked');
assert.equal(checkFeatEligibility(feat('expert in Athletics or Arcana'), ctx).status, 'ok');
assert.equal(checkFeatEligibility(feat('expert in Athletics or a special skill'), ctx).status, 'check');
assert.equal(checkFeatEligibility(feat('trained in Building Lore'), ctx).status, 'blocked');
assert.equal(checkFeatEligibility(feat('trained in Shipbuilding Lore'), ctx).status, 'ok');
assert.equal(checkFeatEligibility(feat('trained in Athletics, Arcana'), ctx).status, 'check');
assert.equal(checkFeatEligibility(feat('Vicious Swing'), ctx).status, 'ok');
assert.equal(checkFeatEligibility(feat('Vicious Swing or unknown class feature'), ctx).status, 'ok');
assert.equal(checkFeatEligibility(feat(undefined,{n:'Vicious Swing'}),ctx).status,'blocked');
assert.equal(checkFeatEligibility(feat(undefined,{t:['rogue']}),ctx).status,'blocked');
assert.equal(checkFeatEligibility(feat(undefined,{l:6}),ctx).status,'blocked');
assert.equal(isRepeatableFeat(feat(undefined,{d:'You may take this feat again.'})),true);

const draft = createRecommendedDraft('Fighter', 2);
const low = buildCharacterSheetFromDraft({...draft, selectedFeats: ['Slam Down', 'Nimble Dodge', 'Vicious Swing']});
assert.equal(low.feats.some(f=>f.name==='Slam Down'), false);
assert.equal(low.feats.some(f=>f.name==='Nimble Dodge'), false);
assert.equal(low.feats.some(f=>f.name==='Bravery'), false);
assert.equal(low.feats.find(f=>f.name==='Vicious Swing')?.level, lookupCompendiumFeat('Vicious Swing')?.l);
const high = buildCharacterSheetFromDraft({...draft, level:4, selectedFeats:['Slam Down']});
assert.equal(high.feats.find(f=>f.name==='Slam Down')?.level,4);
assert.equal(high.feats.find(f=>f.name==='Bravery')?.level,3);
assert.ok(high.feats.some(f=>f.category==='Skill'));

// Inventory declared automation, not proven behavior. Generic custom actions
// and passives need separate behavioral tests before they count as complete.
const counts: Record<string,{total:number,automated:number,resolved:number,custom:number}> = {};
for (const f of listCompendiumFeats(f => f.l <= 4 && featKind(f) === 'class')) {
  const entry = classifyImportedFeat(f.n,'Class',f.l);
  for (const t of f.t.filter(t => t === ctx.className.toLowerCase() || /^[a-z]+$/.test(t))) {
    if (!['alchemist','animist','barbarian','bard','champion','cleric','commander','druid','exemplar','fighter','guardian','gunslinger','inventor','investigator','kineticist','magus','monk','necromancer','oracle','psychic','ranger','rogue','runesmith','sorcerer','summoner','swashbuckler','thaumaturge','witch','wizard'].includes(t)) continue;
    const row = counts[t] ??= {total:0,automated:0,resolved:0,custom:0};
    row.total++; row[entry.ruleStatus]++;
  }
}
assert.ok(counts.fighter?.total > 0);
console.table(counts);
console.log('Class feat eligibility, classification and builder regressions passed.');

import { auditClassFeatSlots, classFeatSlots, subclassFeatGrants } from '../src/lib/classFeatSlots';
const fighter = {...createRecommendedDraft('Fighter',4),selectedFeats:['Vicious Swing','Double Slice','Slam Down']};
assert.deepEqual(classFeatSlots(fighter).map(s=>s.level),[1,2,4]);
const allocation = auditClassFeatSlots(fighter);
assert.equal(allocation.used,3);
assert.equal(allocation.assigned.get(2)?.level,4);
assert.deepEqual(allocation.unmatched,[]);
assert.equal(auditClassFeatSlots({...fighter,level:1}).unmatched.length,2);
const casterDraft = createRecommendedDraft('Wizard',1);
assert.equal(classFeatSlots(casterDraft).length,0);
assert.equal(classFeatSlots({...casterDraft,subclassName:'School of Unified Magical Theory'}).length,1);
assert.equal(classFeatSlots({...casterDraft,ancestryName:'Human',selectedFeats:['Natural Ambition']}).length,1);
assert.equal(classFeatSlots(createRecommendedDraft('Barbarian',1)).length,2);
assert.equal(classFeatSlots(createRecommendedDraft('Kineticist',1)).length,3);
assert.equal(classFeatSlots(createRecommendedDraft('Kineticist',5)).length,6);
assert.deepEqual(subclassFeatGrants('Druid','Animal Order'),['Animal Companion']);
assert.deepEqual(subclassFeatGrants('Bard','Maestro Muse'),['Lingering Composition']);
const druid = buildCharacterSheetFromDraft({...createRecommendedDraft('Druid',1),selectedFeats:[]});
assert.equal(druid.feats.find(f=>f.name==='Animal Companion')?.slot,'Subclass grant');
const cleric = buildCharacterSheetFromDraft({...createRecommendedDraft('Cleric',1),subclassName:'Cloistered Cleric',selectedFeats:[]});
assert.ok(cleric.feats.some(f=>f.name==='Domain Initiate'));
assert.ok(!cleric.feats.some(f=>f.name==='Shield Block'));
assert.equal(isRepeatableFeat(feat(undefined,{d:'You can take this feat up to three times.'})),true);
console.log('Class feat slot and fixed subclass grant regressions passed.');

// Player Core 2 Investigator methodology grants do not consume the ordinary class slots.
const investigatorDraft=createRecommendedDraft('Investigator',3);
for(const [method,skill,grants] of [
 ['Empiricism','occultism',["That's Odd",'Expeditious Inspection']],
 ['Forensic Medicine','medicine',['Forensic Acumen','Battle Medicine']],
 ['Interrogation','diplomacy',['No Cause for Alarm','Pointed Question']],
 ['Alchemical Sciences','crafting',['Alchemical Crafting','Quick Tincture']],
] as const){
 const d={...investigatorDraft,subclassName:method,investigatorMethodologySkill:'occultism' as const,selectedFeats:[...grants],trainedSkills:[]};
 const sheet=buildCharacterSheetFromDraft(d);
 assert.ok(sheet.skills[skill].profRank>=2);
 assert.ok(sheet.skills.society.profRank>=2);
 for(const name of [...grants,'On the Case','Devise a Stratagem','Strategic Strike','Keen Recollection','Skillful Lessons'])assert.ok(sheet.feats.some(f=>f.name===name),method+': '+name);
 assert.equal(auditClassFeatSlots(d).used,0);
 assert.equal(classFeatSlots(d).length,2);
}
const earlyInvestigator=buildCharacterSheetFromDraft({...investigatorDraft,level:1,subclassName:'Interrogation',trainedSkills:[],selectedFeats:[]});
assert.ok(!earlyInvestigator.feats.some(f=>f.name==='Keen Recollection'||f.name==='Skillful Lessons'));
assert.equal(earlyInvestigator.skills.diplomacy.profRank,2);

import { styleBravado, swashbucklerStyle, swashbucklerStyleSkill, panacheAfterBravado, swashbucklerBravado, raisedShieldACBonus } from '../src/lib/playerRules';
const styleCases = [
 ['Braggart','intimidation',['demoralize'],undefined],
 ['Fencer','deception',['feint','create-diversion'],undefined],
 ['Gymnast','athletics',['grapple','reposition','shove','trip'],undefined],
 ['Wit','diplomacy',['bon-mot'],'Bon Mot'],
 ['Battledancer','performance',['perform'],'Fascinating Performance'],
 ['Rascal','thievery',['dirty-trick'],'Dirty Trick'],
] as const;
for(const [style,skill,actions,featName] of styleCases) {
 const draft={...createRecommendedDraft('Swashbuckler',1),subclassName:style,selectedFeats:[],trainedSkills:[]};
 const sheet=buildCharacterSheetFromDraft(draft);
 assert.equal(sheet.skills[skill].profRank,2);
 assert.equal(sheet.skills.acrobatics.profRank,2);
 assert.equal(swashbucklerStyle(style)?.skill,skill);
 assert.ok(styleBravado(style,'tumble'));
 for(const action of actions) assert.ok(styleBravado(style,action));
 assert.equal(styleBravado(style,'disarm'),false);
 if(featName) assert.equal(sheet.feats.find(f=>f.name===featName)?.slot,'Subclass grant');
 assert.ok(!sheet.feats.some(f=>f.name==='Opportune Riposte'));
 const level3=buildCharacterSheetFromDraft({...draft,level:3});
 for(const name of ['Opportune Riposte','Vivacious Speed','Stylish Tricks','Fortitude Expertise'])
   assert.equal(level3.feats.find(f=>f.name===name)?.level,3);
}
assert.deepEqual(swashbucklerStyleSkill('Fighter','Gymnast'),[]);
assert.equal(styleBravado('Braggart','feint'),false);
assert.equal(styleBravado('Gymnast Fencer','trip'),false);
assert.equal(styleBravado('Fencer','create diversion'),true);
const tempPanache=panacheAfterBravado([],'failure','swash');
assert.equal(tempPanache[0].expiresOnId,'swash');
assert.equal(tempPanache[0].durationRounds,2);
const fullPanache=panacheAfterBravado(tempPanache,'success','swash');
assert.equal(fullPanache[0].durationRounds,undefined);
assert.deepEqual(panacheAfterBravado(fullPanache,'failure','swash'),fullPanache);
assert.deepEqual(panacheAfterBravado([],'criticalFailure','swash'),[]);
console.log('Swashbuckler style acquisition and Bravado membership regressions passed.');

const swashActor={side:'pc' as const,className:'Swashbuckler',level:1,playerSubclass:'Fencer',playerSpecials:[],
 feats:[classifyImportedFeat('Disarming Flair','Class',1),classifyImportedFeat('Elegant Buckler','Class',1)],
 shield:{name:'Buckler',acBonus:1,hardness:3,maxHp:6,currentHp:6}};
assert.equal(swashbucklerBravado(swashActor,'disarm'),true);
assert.equal(swashbucklerBravado({...swashActor,feats:[]},'disarm'),false);
assert.equal(swashbucklerBravado({...swashActor,className:'Fighter'},'disarm'),false);
assert.equal(swashbucklerBravado({...swashActor,level:0},'disarm'),false);
assert.equal(swashbucklerBravado(swashActor,'feint'),true);
assert.equal(raisedShieldACBonus(swashActor),2);
assert.equal(raisedShieldACBonus({...swashActor,feats:[]}),1);
assert.equal(raisedShieldACBonus({...swashActor,className:'Fighter'}),1);
assert.equal(raisedShieldACBonus({...swashActor,shield:{...swashActor.shield,name:'Wooden Shield'}}),1);
assert.equal(raisedShieldACBonus({...swashActor,shield:undefined}),0);
console.log('Disarming Flair and Elegant Buckler regressions passed.');
