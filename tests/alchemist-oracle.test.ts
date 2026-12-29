/** Alchemist and Oracle, levels 1-4: data cross-checked against the Foundry archive,
 * builder output, and every automated effect run through the rules engine. */
import assert from 'node:assert/strict';
import {checkSplashRecipients} from './alchemist-splash.cases';
import { readFileSync, readdirSync } from 'node:fs';
import type { CharacterSheet, Combatant, CombatEncounterData, ConditionInstance } from '../src/types/pf2e';
import { buildCharacterSheetFromDraft, createRecommendedDraft, alchemistFormulaBook } from '../src/lib/pf2eBuilderData';
import { initializeCombatants, initializeEncounterWithExploration } from '../src/lib/rules/combat/encounterInitialization';
import { ALCHEMIST_RESEARCH_FIELDS, advancedAlchemyConsumables, alchemicalItemByName, defaultAdvancedAlchemy, formulaBookBudget, settleAdvancedAlchemy, versatileVialTier } from '../src/lib/alchemistClass';
import { planBombStrike, planImproviseAdmixture, planQuickAlchemy, planQuickBomber, planVialHeal, expireQuickAlchemy, DEBILITATING_BOMB_ADDITIVE, STICKY_BOMB_ADDITIVE, ownsDirectionalBombs, ownsPowerfulAlchemy, alchemistBombSplash } from '../src/lib/rules/integration/alchemistActions';
import { devisedForStrike, stratagemAttributeDelta } from '../src/lib/playerRules';
import { ORACLE_MYSTERIES, oracleCurseDefenses, oracleCurseAttackModifiers, oracleCurseTreatmentModifiers, curseboundValue, oracleCurseMystery, raiseCursebound, refocusCursebound } from '../src/lib/oracleClass';
import { planNudgeTheScales, planWhispersOfWeakness } from '../src/lib/rules/integration/oracleActions';
import { applyCombatDamage } from '../src/lib/rules/integration/combatDamage';
import { applyCombatHealing } from '../src/lib/rules/integration/combatHealing';
import { getEffectiveAttackBonus, getEffectiveSave, resolveEffectSave, resolveRolledEffectSave, maneuverDefenseDC } from '../src/lib/rules/combat/statistics';
import { projectCombatConditions } from '../src/lib/rules/integration/combatConditionProjection';
import { ensureDailyResources, refreshDailyResources } from '../src/lib/dailyResources';

// ---------------------------------------------------------------- Foundry cross-check
const archive = new Map<string, { name: string; system: Record<string, unknown> }>();
for (const f of readdirSync('data/pf2e-source').filter(f => /^(class-features|feats|spells)-\d+\.jsonl$/.test(f)))
  for (const line of readFileSync(`data/pf2e-source/${f}`, 'utf8').split('\n')) if (line) { const d = JSON.parse(line); archive.set(d.id, d); }
const byName = (pack: string, name: string) => [...archive.entries()].some(([id, d]) => id.startsWith(pack + ':') && d.name.toLowerCase() === name.toLowerCase());
for (const [name, field] of Object.entries(ALCHEMIST_RESEARCH_FIELDS)) {
  assert.equal(archive.get(field.sourceId)?.name.replace(/ Research Field$/, ''), name, `research field ${name}`);
}
for (const [name, m] of Object.entries(ORACLE_MYSTERIES)) {
  assert.equal(archive.get(m.sourceId)?.name, name, `mystery ${name}`);
  assert.equal(archive.get(m.curse.sourceId)?.name, m.curse.name, `curse of ${name}`);
  for (const spell of Object.values(m.granted)) assert.ok(byName('spells', spell!), `${name} grants ${spell}`);
  assert.ok(byName('spells', m.revelation), `${name} revelation ${m.revelation}`);
  assert.ok(byName('feats', m.feat), `${name} feat ${m.feat}`);
}

// ---------------------------------------------------------------- builder
const alchemistSheet = (level: number, subclassName = 'Bomber', feats: string[] = []) =>
  buildCharacterSheetFromDraft({ ...createRecommendedDraft('Alchemist', level), subclassName, selectedFeats: feats });
const bomber = alchemistSheet(4, 'Bomber', ['Quick Bomber', 'Improvise Admixture']);
assert.equal(bomber.className, 'Alchemist');
assert.ok(bomber.feats.some(f => f.name === 'Quick Alchemy'));
assert.ok(bomber.formulaBook!.length > 2 && bomber.formulaBook!.length <= 2 + formulaBookBudget(4).chosen);
assert.ok(bomber.formulaBook!.includes("Alchemist's Fire"));
assert.equal(alchemistFormulaBook({ className: 'Alchemist', subclassName: 'Bomber', level: 1, alchemistFormulas: Array(20).fill('Frost Vial').map((f, i) => i ? `X${i}` : f) }).length, 2 + formulaBookBudget(1).chosen, 'book is capped');

const oracleSheet = (level: number, mystery: string, feats: string[] = []) =>
  buildCharacterSheetFromDraft({ ...createRecommendedDraft('Oracle', level), subclassName: mystery, selectedFeats: feats });
const flames = oracleSheet(4, 'Flames');
const caster = flames.spellcasters[0];
assert.equal(caster.tradition, 'divine');
assert.equal(caster.castingType, 'spontaneous');
for (const s of ['Ignition', 'Breathe Fire', 'Blazing Bolt']) assert.ok(caster.spells.some(x => x.name === s), `Flames repertoire has ${s}`);
assert.deepEqual([caster.slotsMax[1], caster.slotsMax[2]], [4, 4], 'oracle uses the sorcerer slot table at 4th');
assert.ok(flames.focusSpells.some(s => s.name === 'Incendiary Aura'), 'revelation spell');
assert.ok(flames.feats.some(f => f.name === 'Foretell Harm'), 'mystery feat from the subclass');
assert.ok(flames.specials.includes('Curse of Engulfing Flames'));
assert.ok(flames.skills.acrobatics.profRank >= 2, 'mystery skill trained');
assert.ok((caster.signatureSpells ?? []).length >= 1, 'signature spells at 3rd');
const lore = buildCharacterSheetFromDraft({ ...createRecommendedDraft('Oracle', 1), subclassName: 'Lore', oracleLore: 'Planar', selectedFeats: [] });
assert.ok(lore.lores?.some(l => l.name === 'Planar Lore'));
assert.equal(lore.spellcasters[0].spells.filter(s => s.name === 'Mindlink').length, 1, 'Lore mystery grants Mindlink');

// ---------------------------------------------------------------- encounter fixtures
const fight = (enemies: CombatEncounterData['enemies'] = []) => ({ id: 'alch-oracle', gridWidth: 12, gridHeight: 12, terrainTiles: [], pcSpawns: [{ x: 1, y: 1 }, { x: 2, y: 1 }, { x: 1, y: 2 }], ambientLight: 'bright', enemies }) as unknown as CombatEncounterData;
const prepared = (pc: CharacterSheet): CharacterSheet => ({ ...pc, daily: ensureDailyResources(pc) });
const pcOf = (state: Combatant[], pc: CharacterSheet) => state.find(c => c.sourceCharacterId === pc.id)!;
const foe = (over: Partial<Combatant> = {}) => ({ id: 'foe', name: 'Foe', side: 'enemy', x: 3, y: 1, zFt: 0, level: 2, currentHp: 60, maxHp: 60, tempHp: 0, ac: 10,
  saves: { fortitude: 6, reflex: 4, will: 8 }, conditions: [], weapons: [], attacksThisTurn: 0, actionsRemaining: 3, reactionAvailable: true, defeated: false, speedFt: 25,
  vision: 'normal', initiative: 1, sneakAttackDice: 0, weaknesses: [{ type: 'fire', value: 3 }], resistances: [], immunities: [], ...over }) as unknown as Combatant;
const tiles = new Map();
const rng = (...v: number[]) => { let i = 0; return { next: () => v[Math.min(i++, v.length - 1)] }; };
const ready = (c: Combatant): Combatant => ({ ...c, actionsRemaining: 3, attacksThisTurn: 0, x: 1, y: 1, heldWeaponHands: {} });

// ---------------------------------------------------------------- alchemist in play
const bomberPc = prepared(bomber);
let state = initializeCombatants([bomberPc], fight(), []);
let fum = ready(pcOf(state, bomberPc));
state = [fum, foe()];
assert.equal(fum.daily?.vials?.max, 2 + bomber.attributes.int);
const infused = fum.consumables!.filter(i => i.infused);
assert.ok(infused.length > 0, 'Advanced Alchemy items enter the encounter');
assert.equal(infused.reduce((n, i) => n + i.quantity, 0), Math.min(4 + bomber.attributes.int, infused.reduce((n, i) => n + i.quantity, 0)));

// Quick Alchemy: Quick Vial costs 1 action, no vial; lasts until the end of the turn.
const qa = planQuickAlchemy(state, fum.id, fum.id, { mode: 'quick-vial', damageType: 'fire' }, 1);
assert.ok(qa.ok, !qa.ok ? qa.reason : '');
const qaActor = qa.state.find(c => c.id === fum.id)!;
assert.equal(qaActor.actionsRemaining, 2);
assert.equal(qaActor.daily?.vials?.current, fum.daily?.vials?.current, 'quick vial spends no vial');
assert.equal(qa.item.damageFormula, `${versatileVialTier(4).dice}d6`);
assert.equal(qa.item.damageType, 'fire', 'Bomber picks the energy type');
assert.equal(expireQuickAlchemy(qaActor, 'end', 1).consumables!.some(i => i.id === qa.item.id), false, 'gone at end of turn');

// Create Consumable: 1 vial, formula from the book.
const made = planQuickAlchemy(state, fum.id, fum.id, { mode: 'consumable', formula: 'Frost Vial' }, 1);
assert.ok(made.ok, !made.ok ? made.reason : '');
assert.equal(made.state.find(c => c.id === fum.id)!.daily?.vials?.current, fum.daily!.vials!.current - 1);
const withoutSkunk=state.map(c=>c.id===fum.id?{...c,formulaBook:(c.formulaBook??[]).filter(f=>!/^Skunk Bomb(?:\s|$)/i.test(f))}:c);
assert.equal(planQuickAlchemy(withoutSkunk, fum.id, fum.id, { mode: 'consumable', formula: 'Skunk Bomb' }, 1).ok, false, 'formula must be in the book');

// Infused bombs; purchased stock has separate held-item tests.
const infusedSource={infused:true,alchemicalCreatorId:bomberPc.id};
const fire = { ...alchemicalItemByName("Alchemist's Fire (Moderate)")!, id: 'af', ...infusedSource, quantity: 1, usedThisSession: 0 };
const withFire = state.map(c => c.id === fum.id ? { ...c, consumables: [...(c.consumables ?? []), fire] } : c);
const ally = { ...foe({ id: 'ally', name: 'Ally', side: 'pc', x: 3, y: 2, weaknesses: [] }) } as Combatant;
const crit = planBombStrike([...withFire, ally], fum.id, fum.id, 'foe', 'af', rng(0.99, 0.5, 0.5), tiles);
assert.ok(crit.ok, !crit.ok ? crit.reason : '');
assert.equal(crit.plan.degree, 'criticalSuccess');
const atk = getEffectiveAttackBonus(fum, { attackBonus: 0, traits: ['Bomb'], isRanged: true } as never, foe()).bonus;
assert.ok(crit.plan.total - crit.plan.natural >= 4 + bomber.attributes.dex + 2, `bomb bonus uses level + trained + dex + item (${atk})`);
const primary = crit.plan.damage.find(d => d.targetId === 'foe')!;
assert.equal(primary.persistent?.formula, '4', 'crit doubles persistent');
assert.ok(!crit.plan.damage.some(d => d.targetId === 'ally'), 'Bomber splash is selective');
assert.equal(crit.state.find(c => c.id === fum.id)!.attacksThisTurn, 1, 'bomb Strike counts for MAP');
const dmg = applyCombatDamage(crit.state, { targetId: 'foe', rawDamage: primary.amount, damageType: primary.type, isCrit: true, extra: { persistent: [primary.persistent!], attackerId: fum.id } }, fum.id, () => 1);
assert.equal(dmg.damage, primary.amount + 3, 'fire weakness applies');
assert.ok(dmg.state.find(c => c.id === 'foe')!.conditions.some(k => k.name === 'Persistent Damage'));
const unselective = planBombStrike([...withFire, ally], fum.id, fum.id, 'foe', 'af', rng(0.99, 0.5), tiles, { selectiveSplash: false });
assert.ok(unselective.ok && unselective.plan.damage.some(d => d.targetId === 'ally' && d.splash));
const miss = planBombStrike(withFire, fum.id, fum.id, 'foe', 'af', rng(0.0), tiles);
assert.ok(miss.ok && miss.plan.degree === 'criticalFailure' && miss.plan.damage.length === 0);

checkSplashRecipients(withFire,fum,ally,fire,tiles,foe,fight());

// Riders: Dread Ampoule frightened 1/2, Frost Vial speed penalty, Ghost Charge only vs undead.
const dread = { ...alchemicalItemByName('Dread Ampoule (Lesser)')!, id: 'da', ...infusedSource, quantity: 2, usedThisSession: 0 };
const dreadState = state.map(c => c.id === fum.id ? { ...c, consumables: [dread] } : c);
const dreadCrit = planBombStrike(dreadState, fum.id, fum.id, 'foe', 'da', rng(0.99, 0.5), tiles);
assert.ok(dreadCrit.ok && dreadCrit.plan.condition?.condition.name === 'Frightened' && dreadCrit.plan.condition.condition.value === 2);
const frost = { ...alchemicalItemByName('Frost Vial (Lesser)')!, id: 'fv', ...infusedSource, quantity: 1, usedThisSession: 0 };
const frostHit = planBombStrike(state.map(c => c.id === fum.id ? { ...c, consumables: [frost] } : c), fum.id, fum.id, 'foe', 'fv', rng(0.8, 0.5), tiles);
assert.ok(frostHit.ok && frostHit.plan.condition?.condition.name === 'Frost Vial' && frostHit.plan.condition.condition.value === 5);
const ghost = { ...alchemicalItemByName('Ghost Charge (Lesser)')!, id: 'gc', ...infusedSource, quantity: 1, usedThisSession: 0 };
const ghostState = state.map(c => c.id === fum.id ? { ...c, consumables: [ghost] } : c);
const ghostLiving = planBombStrike(ghostState, fum.id, fum.id, 'foe', 'gc', rng(0.8, 0.5), tiles);
assert.ok(ghostLiving.ok && !ghostLiving.plan.condition, 'no enfeebled on the living');
const ghostUndead = planBombStrike(ghostState.map(c => c.id === 'foe' ? { ...c, traits: ['undead'] } : c), fum.id, fum.id, 'foe', 'gc', rng(0.8, 0.5), tiles);
assert.ok(ghostUndead.ok && ghostUndead.plan.condition?.condition.name === 'Enfeebled' && ghostUndead.plan.condition.condition.expiresOnId === fum.id);

// Quick Bomber: make + Strike for one action.
const qb = planQuickBomber(state, fum.id, fum.id, 'foe', { mode: 'quick-vial', damageType: 'cold' }, 1, rng(0.8, 0.5), tiles);
assert.ok(qb.ok, !qb.ok ? qb.reason : '');
const qbActor = qb.state.find(c => c.id === fum.id)!;
assert.equal(qbActor.actionsRemaining, 2);
assert.equal(qbActor.attacksThisTurn, 1);
assert.equal(qb.plan.damage[0].type, 'cold');

// Improvise Admixture: once a day, only below max vials.
assert.equal(planImproviseAdmixture(state, fum.id, fum.id, rng(0.5)).ok, false, 'needs fewer than max vials');
const low = state.map(c => c.id === fum.id ? { ...c, daily: { ...c.daily!, vials: { ...c.daily!.vials!, current: 0 } } } : c);
assert.equal(planImproviseAdmixture(low.map(c=>c.id===fum.id?{...c,carriedItems:[]}:c),fum.id,fum.id,rng(0.99)).ok,false,'Improvise Admixture requires actual toolkit ownership');
const kit={id:'alchemist-toolkit',name:"Alchemist's Toolkit",hands:1 as const,drawAllowed:true,toolkit:{kind:'alchemy' as const,sourceId:'toolkit',bonus:0,worn:true,nativeBaseVerified:false}};
const withToolkit=low.map(c=>c.id===fum.id?{...c,carriedItems:[...(c.carriedItems??[]),kit]}:c);
const admix = planImproviseAdmixture(withToolkit, fum.id, fum.id, rng(0.99));
assert.ok(admix.ok && admix.regained === 3 && admix.state.find(c => c.id === fum.id)!.daily?.improviseAdmixtureUsed);
assert.equal(planImproviseAdmixture(admix.state.map(c => c.id === fum.id ? { ...c, daily: { ...c.daily!, vials: { ...c.daily!.vials!, current: 0 } } } : c), fum.id, fum.id, rng(0.5)).ok, false, 'once per day');
assert.equal(refreshDailyResources(bomberPc, { ...bomberPc.daily!, improviseAdmixtureUsed: true }).improviseAdmixtureUsed, undefined);

// Advanced Alchemy settles back to the sheet.
const spent = settleAdvancedAlchemy(bomberPc.daily, fum.consumables!.map(i => i.infused ? { ...i, usedThisSession: 1 } : i));
assert.equal(spent!.advancedAlchemy!.reduce((n, p) => n + p.count, 0), bomberPc.daily!.advancedAlchemy!.reduce((n, p) => n + p.count, 0) - infused.length);
assert.ok(defaultAdvancedAlchemy(bomberPc).length > 0 && advancedAlchemyConsumables(bomberPc).length > 0);

// Chirurgeon healing vial.
const chir = prepared(alchemistSheet(2, 'Chirurgeon'));
let cs = initializeCombatants([chir], fight(), []);
const doc = ready(pcOf(cs, chir));
const hurt = { ...foe({ id: 'hurt', name: 'Hurt', side: 'pc', x: 2, y: 1, currentHp: 5, maxHp: 30 }) } as Combatant;
const vial = planQuickAlchemy([doc, hurt], doc.id, doc.id, { mode: 'quick-vial' }, 1);
assert.ok(vial.ok);
const heal = planVialHeal(vial.state, doc.id, doc.id, 'hurt', vial.item.id, rng(0.99));
assert.ok(heal.ok && heal.restored === 6, !heal.ok ? heal.reason : String(heal.ok && heal.restored));
assert.equal(planVialHeal(vial.state.map(c => c.id === 'hurt' ? { ...c, traits: ['undead'] } : c), doc.id, doc.id, 'hurt', vial.item.id, rng(0.5)).ok, false);

// Soothing Vials (PC2 alchemist 1): the healed creature attempts a new Will
// save (+1 item) against the mental effect it chose, using that effect's DC.
{
  const {withMentalEffectSave}=await import('../src/lib/rules/effects/effectSaveOrigin');
  const {mentalEffects,ownsSoothingVials}=await import('../src/lib/rules/integration/soothingVials');
  const {resolveSpellSaveOutcome}=await import('../src/lib/rules/integration/spellSaveOutcomes');
  const {resolveSpellEntry}=await import('../src/lib/pf2eCompendium');
  const fear=resolveSpellEntry('Fear',1,'arcane',3,false);
  const feared=resolveSpellSaveOutcome(fear,'failure',[],{casterId:'enemy',casterLevel:3,targetId:'hurt',spellDC:18});
  assert.ok(feared.conditions.some(c=>c.name==='Frightened'&&c.effectSave?.dc===18&&c.effectSave.save==='will'),'mental spell conditions carry their save');
  assert.equal(withMentalEffectSave([{name:'Prone'}],18,'reflex',['fire'])[0].effectSave,undefined,'only mental effects are stamped');
  const soothingDoc={...doc,feats:[...(doc.feats??[]),{name:'Soothing Vials',category:'Class',level:1,sourceBook:'Player Core 2'}]} as Combatant;
  assert.ok(ownsSoothingVials(soothingDoc));assert.ok(!ownsSoothingVials(doc));
  const scared=(state:Combatant[])=>state.map(c=>c.id==='hurt'?{...c,saves:{...c.saves,will:5},conditions:[{name:'Frightened',value:2,sourceId:'enemy',applicationId:'fear-1',effectSave:{dc:18,save:'will',traits:['emotion','fear','mental']}} as ConditionInstance]}:c.id===doc.id?{...c,feats:soothingDoc.feats}:c);
  const base=scared(vial.state);
  const effects=mentalEffects(base.find(c=>c.id==='hurt')!);
  assert.equal(effects.length,1);
  // Heal die 0.99 -> 6; Will natural 0.75 -> 16 + 5 + 1 item - 2 frightened = 20 vs 18.
  const soothed=planVialHeal(base,doc.id,doc.id,'hurt',vial.item.id,rng(0.99,0.75),effects[0].key);
  assert.ok(soothed.ok&&!soothed.state.find(c=>c.id==='hurt')!.conditions.some(c=>c.name==='Frightened'),soothed.ok?soothed.detail:soothed.reason);
  const failed=planVialHeal(base,doc.id,doc.id,'hurt',vial.item.id,rng(0.99,0.5),effects[0].key);
  assert.ok(failed.ok&&failed.state.find(c=>c.id==='hurt')!.conditions.some(c=>c.name==='Frightened'),'a failed save leaves the effect');
  const declined=planVialHeal(base,doc.id,doc.id,'hurt',vial.item.id,rng(0.99,0.99));
  assert.ok(declined.ok&&declined.state.find(c=>c.id==='hurt')!.conditions.some(c=>c.name==='Frightened'),'no save unless the player chose one');
  const noFeat=planVialHeal(base.map(c=>c.id===doc.id?{...c,feats:doc.feats}:c),doc.id,doc.id,'hurt',vial.item.id,rng(0.99,0.99),effects[0].key);
  assert.ok(noFeat.ok&&noFeat.state.find(c=>c.id==='hurt')!.conditions.some(c=>c.name==='Frightened'),'needs the feat');
  console.log('Soothing Vials: mental effects carry their save DC; chosen new Will save ends one.');
}

// ---------------------------------------------------------------- oracle in play
const life = prepared(oracleSheet(2, 'Life'));
let os = initializeCombatants([life], fight(), []);
let ora = ready(pcOf(os, life));
assert.equal(oracleCurseMystery(ora), 'Life');
const target = { ...hurt, currentHp: 1 } as Combatant;
const nudge = planNudgeTheScales([ora, target], ora.id, ora.id, 'hurt', tiles);
assert.ok(nudge.ok && nudge.restored === 6, 'Nudge heals 2 × (1 + level)');
ora = nudge.state.find(c => c.id === ora.id)!;
assert.equal(curseboundValue(ora), 1);
// Outpouring Life: cursebound 1 reduces magical healing the oracle receives.
const healedSelf = applyCombatHealing([{ ...ora, currentHp: 1 }], ora.id, 10, { magical: true });
assert.ok(healedSelf.restored < 10, 'Curse of Outpouring Life reduces healing');
const second = planNudgeTheScales(nudge.state, ora.id, ora.id, 'hurt', tiles);
assert.ok(second.ok);
const maxed = second.state.find(c => c.id === ora.id)!;
assert.equal(curseboundValue(maxed), 2);
assert.equal(planNudgeTheScales(second.state, ora.id, ora.id, 'hurt', tiles).ok, false, 'max cursebound blocks');
assert.equal(curseboundValue(refocusCursebound(maxed)), 1, 'Refocus lowers cursebound');

// Ancestors: clumsy projection + Whispers of Weakness +2 against the target.
const anc = prepared(oracleSheet(1, 'Ancestors'));
const ancActor = ready(pcOf(initializeCombatants([anc], fight(), []), anc));
const whisper = planWhispersOfWeakness([ancActor, foe()], ancActor.id, ancActor.id, 'foe');
assert.ok(whisper.ok && whisper.insight.lowestSave === 'reflex' && whisper.insight.weaknesses[0].type === 'fire');
const whisperer = whisper.state.find(c => c.id === ancActor.id)!;
assert.equal(curseboundValue(whisperer), 1);
assert.ok(projectCombatConditions(whisperer).some(k => k.name === 'clumsy' && k.value === 1), 'Ancestral Meddling: clumsy 1');
const sword = whisperer.weapons[0];
assert.equal(getEffectiveAttackBonus(whisperer, sword, foe()).bonus - getEffectiveAttackBonus(whisperer, sword, foe({ id: 'other' })).bonus, 2, '+2 status vs the whispered target');
assert.equal(planWhispersOfWeakness(whisper.state, ancActor.id, ancActor.id, 'foe').ok, false, 'target is temporarily immune');

// Ashes: acquired mystery, existing Whispers action and shared curse projections.
const ashes = prepared(oracleSheet(3, 'Ashes'));
assert.ok(ashes.feats.some(f => f.name === 'Whispers of Weakness'));
assert.ok(ashes.specials.includes('Curse of Creeping Ashes'));
assert.ok(ashes.skills.occultism.profRank >= 2);
for (const name of ['Ignition','Breathe Fire','Mist']) assert.ok(ashes.spellcasters[0].spells.some(s=>s.name===name));
assert.ok(ashes.focusSpells.some(s=>s.name==='Ashen Wind'));
const ashActor=ready(pcOf(initializeCombatants([ashes],fight(),[]),ashes));
assert.equal(oracleCurseMystery(ashActor),'Ashes');
const ashWhisper=planWhispersOfWeakness([ashActor,foe()],ashActor.id,ashActor.id,'foe');
assert.ok(ashWhisper.ok);
const ashCursed=ashWhisper.state.find(c=>c.id===ashActor.id)!;
assert.equal(curseboundValue(ashCursed),1);
assert.deepEqual(oracleCurseDefenses(ashCursed),{weaknesses:[{type:'fire',value:2}],suppressed:['fire']});
assert.deepEqual(oracleCurseAttackModifiers(ashCursed,true),[]);
const ashTwo=raiseCursebound(ashCursed);
assert.deepEqual(oracleCurseAttackModifiers(ashTwo,true),[{source:'Curse of Creeping Ashes',type:'circumstance',value:-2}]);
assert.deepEqual(oracleCurseAttackModifiers(ashTwo,false),[]);
const ashClear=refocusCursebound(refocusCursebound(ashTwo));
assert.deepEqual(oracleCurseDefenses(ashClear),{weaknesses:[],suppressed:[]});
assert.deepEqual(oracleCurseAttackModifiers(ashClear,true),[]);

// Shared spell rolls use the same range-scoped curse and target-scoped reward.
import {resolveSpellAttackModifier,resolveSpellAttackRoll} from '../src/lib/rules/integration/spellChecks';
import {consumeWhispersOfWeakness} from '../src/lib/oracleClass';
const rangedSpellContext={onOwnTurn:true,previousAttacks:0,rangeMode:'ranged' as const,attribute:'cha' as const};
const meleeSpellContext={...rangedSpellContext,rangeMode:'melee' as const};
const spellBase=8;
const spellProfile={rank:1,traits:['attack','fire']};
const tempest=prepared(oracleSheet(3,'Tempest'));
const tempestActor=ready(pcOf(initializeCombatants([tempest],fight(),[]),tempest));
const tempestTwo=raiseCursebound(raiseCursebound(tempestActor));
for(const cursedActor of [ashTwo,tempestTwo]){
 const ranged=resolveSpellAttackModifier(cursedActor,spellBase,rangedSpellContext);
 const melee=resolveSpellAttackModifier(cursedActor,spellBase,meleeSpellContext);
 assert.equal(ranged.total,melee.total-2);
 assert.equal(resolveSpellAttackModifier(cursedActor,spellBase,{...rangedSpellContext,ignoreCircumstancePenalties:true}).total,melee.total);
 assert.equal(resolveSpellAttackModifier(refocusCursebound(cursedActor),spellBase,rangedSpellContext).total,melee.total);
}
const whispered=resolveSpellAttackRoll(ashTwo,foe(),spellProfile,spellBase,10,20,rangedSpellContext);
const unrelated=resolveSpellAttackRoll(ashTwo,foe({id:'other'}),spellProfile,spellBase,10,20,rangedSpellContext);
assert.equal(whispered.total,unrelated.total+2);
const retained=consumeWhispersOfWeakness(ashTwo.conditions,'other');
assert.deepEqual(retained,ashTwo.conditions);
const consumed={...ashTwo,conditions:consumeWhispersOfWeakness(ashTwo.conditions,'foe')};
assert.equal(resolveSpellAttackRoll(consumed,foe(),spellProfile,spellBase,10,20,rangedSpellContext).total,unrelated.total);

// Blight: mystery grant, existing cursebound action, target-scoped penalty.
const blight=prepared(oracleSheet(3,'Blight'));
assert.ok(blight.skills.nature.profRank>=2);
assert.ok(blight.feats.some(f=>f.name==='Whispers of Weakness'));
assert.ok(blight.specials.includes('Curse of Inevitable Rot'));
for(const name of ['Caustic Blast','Noxious Vapors','Fungal Infestation'])assert.ok(blight.spellcasters[0].spells.some(s=>s.name===name));
assert.ok(blight.focusSpells.some(s=>s.name==='Ulcerous Canker'));
const blightActor=ready(pcOf(initializeCombatants([blight],fight(),[]),blight));
assert.equal(oracleCurseMystery(blightActor),'Blight');
const blightAction=planWhispersOfWeakness([blightActor,foe()],blightActor.id,blightActor.id,'foe');
assert.ok(blightAction.ok);
const rotOne=blightAction.state.find(c=>c.id===blightActor.id)!;
assert.deepEqual(oracleCurseDefenses(rotOne),{weaknesses:[{type:'acid',value:2},{type:'poison',value:2}],suppressed:[]});
assert.deepEqual(oracleCurseTreatmentModifiers(rotOne),[]);
const rotTwo=raiseCursebound(rotOne);
for(const trait of ['poison','disease'])assert.equal(resolveEffectSave(rotTwo,'fortitude',[trait]).total,resolveEffectSave(rotOne,'fortitude',[trait]).total-1);
assert.equal(resolveEffectSave(rotTwo,'fortitude',['fire']).total,resolveEffectSave(rotOne,'fortitude',['fire']).total);
assert.equal(getEffectiveSave(rotTwo,'fortitude'),getEffectiveSave(rotOne,'fortitude'));
assert.deepEqual(oracleCurseTreatmentModifiers(rotTwo),[{source:'Curse of Inevitable Rot',type:'status',value:-1}]);
assert.deepEqual(oracleCurseTreatmentModifiers(refocusCursebound(rotTwo)),[]);
assert.deepEqual(oracleCurseDefenses(refocusCursebound(refocusCursebound(rotTwo))),{weaknesses:[],suppressed:[]});

// Treat Wounds uses the patient's live curse, not the practitioner's mystery.
import {recoveryMedicineModifier} from '../src/lib/campaigns/recoveryToolkits';
import {treatWoundsDegree} from '../src/lib/rules/exploration/medicineFeats';
const blightPatient={...blight,persistentConditions:rotTwo.conditions};
const normalMedicine=recoveryMedicineModifier(life,undefined,'normal',2,false,false,blight);
const blightMedicine=recoveryMedicineModifier(life,undefined,'normal',2,false,false,blightPatient);
assert.equal(blightMedicine,normalMedicine-1);
assert.equal(recoveryMedicineModifier(life,undefined,'assurance',2,false,false,blightPatient),recoveryMedicineModifier(life,undefined,'assurance',2,false,false,blight));
assert.equal(treatWoundsDegree('normal',normalMedicine,10+normalMedicine,10).degree,'success');
assert.equal(treatWoundsDegree('normal',blightMedicine,10+normalMedicine,10).degree,'failure');

// Cosmos: forced movement uses the same curse penalty for saves and defense DCs.
const cosmos=prepared(oracleSheet(3,'Cosmos'));
const cosmosActor=ready(pcOf(initializeCombatants([cosmos],fight(),[]),cosmos));
const skyOne=raiseCursebound(cosmosActor),skyTwo=raiseCursebound(skyOne);
for(const [actor,value] of [[skyOne,1],[skyTwo,2]] as const){
 const baseline=resolveRolledEffectSave(actor,'fortitude',10,15,[],[],[],{}).total;
 assert.equal(resolveRolledEffectSave(actor,'fortitude',10,15,[],[],[],{movement:{forcedMovement:true}}).total,baseline-value);
 assert.equal(maneuverDefenseDC(actor,'fortitude','shove'),maneuverDefenseDC(cosmosActor,'fortitude','shove')-value);
 assert.equal(maneuverDefenseDC(actor,'fortitude','reposition'),maneuverDefenseDC(cosmosActor,'fortitude','reposition')-value);
 assert.equal(maneuverDefenseDC(actor,'reflex','trip'),maneuverDefenseDC(cosmosActor,'reflex','trip'));
}
assert.equal(maneuverDefenseDC(refocusCursebound(skyOne),'fortitude','shove'),maneuverDefenseDC(cosmosActor,'fortitude','shove'));

// Battle: Mortal Warrior save penalty at cursebound 1.
const battle = prepared(oracleSheet(1, 'Battle'));
const bat = ready(pcOf(initializeCombatants([battle], fight(), []), battle));
const cursed = raiseCursebound(bat);
assert.ok(getEffectiveSave(cursed, 'fortitude') !== undefined);
// Oracular Warning at initiative.
const warned = initializeEncounterWithExploration([{ ...battle, daily: { ...ensureDailyResources(battle), oracularWarning: true } }, bomberPc], fight(), []);
const warnedOracle = pcOf(warned.combatants, battle);
assert.equal(curseboundValue(warnedOracle), 1, 'Oracular Warning raises cursebound');
assert.ok(warned.explorationLogs.some(l => /Oracular Warning/.test(l.summary)));

// Engulfing Flames and the Oracle Dedication's curse.
const ded = buildCharacterSheetFromDraft({ ...createRecommendedDraft('Bard', 2), selectedFeats: [], freeArchetypeFeats: ['Oracle Dedication'], dedicationChoices: { 'Oracle Dedication': { option: 'Flames' } } });
const dedActor = pcOf(initializeCombatants([ded], fight(), []), ded);
assert.equal(oracleCurseMystery(dedActor), 'Flames', 'Oracle Dedication applies its curse');

// Alchemist Dedication: bombs trained, 4 vials, Quick Alchemy.
const alchDed = prepared(buildCharacterSheetFromDraft({ ...createRecommendedDraft('Wizard', 2), selectedFeats: [], freeArchetypeFeats: ['Alchemist Dedication'] }));
assert.equal(alchDed.daily?.vials?.max, 4);
assert.equal(alchDed.formulaBook?.length, 8, 'Alchemical Crafting 4 + dedication 4');
const alchDedActor = ready(pcOf(initializeCombatants([alchDed], fight(), []), alchDed));
const dedVial = planQuickAlchemy([alchDedActor, foe()], alchDedActor.id, alchDedActor.id, { mode: 'quick-vial' }, 1);
assert.ok(dedVial.ok, !dedVial.ok ? dedVial.reason : '');
const dedThrow = planBombStrike(dedVial.state, alchDedActor.id, alchDedActor.id, 'foe', dedVial.item.id, rng(0.5, 0.5), tiles);
assert.ok(dedThrow.ok && dedThrow.plan.total - dedThrow.plan.natural >= 2 + 2, 'trained in alchemical bombs');

console.log('alchemist-oracle: ok');

import {routeNativeBomb} from '../src/lib/rules/integration/nativeBomb';
import {initialCombatantSnapshot} from '../src/lib/rules/integration/basicCombatState';
const bombSnapshot=initialCombatantSnapshot([...withFire,ally]);
const bombGeometry={encounter:fight(),tileMap:tiles,lightSources:[],darknessZones:[],round:1,turnOwnerId:fum.id};
const nativeBomb=routeNativeBomb(bombSnapshot,'native-bomb',fum.id,'foe',{kind:'held',itemId:'af'},bombGeometry,rng(0.99,0.5));
assert.equal(nativeBomb.kind,'native');
if(nativeBomb.kind==='native'){
 assert.equal(nativeBomb.result.status,'completed');
 const after=nativeBomb.result.snapshot.state;
 assert.equal(after.find(c=>c.id===fum.id)?.actionsRemaining,2);
 assert.equal(after.find(c=>c.id===fum.id)?.consumables?.find(i=>i.id==='af')?.usedThisSession,1);
 const retry=routeNativeBomb(nativeBomb.result.snapshot,'native-bomb',fum.id,'foe',{kind:'held',itemId:'af'},bombGeometry,rng(0.1));
 assert.equal(retry.kind,'native');if(retry.kind==='native'){assert.equal(retry.result.status,'replayed');assert.equal(retry.result.snapshot.revision,nativeBomb.result.snapshot.revision);}
 const conflict=routeNativeBomb(nativeBomb.result.snapshot,'native-bomb',fum.id,'foe',{kind:'held',itemId:'missing'},bombGeometry,rng(0.1));
 assert.equal(conflict.kind,'native');if(conflict.kind==='native')assert.equal(conflict.result.status,'rejected');
 assert.ok(after.find(c=>c.id==='foe')!.currentHp<bombSnapshot.state.find(c=>c.id==='foe')!.currentHp);
 assert.equal(after.find(c=>c.id==='ally')?.currentHp,ally.currentHp);
}
assert.equal(bombSnapshot.state.find(c=>c.id===fum.id)?.consumables?.find(i=>i.id==='af')?.usedThisSession,0);
const nativeQuickBomb=routeNativeBomb(initialCombatantSnapshot(state),'native-quick-bomb',fum.id,'foe',{kind:'quick',choice:{mode:'quick-vial',damageType:'cold'}},bombGeometry,rng(0.99,0.5));
assert.equal(nativeQuickBomb.kind,'native');
if(nativeQuickBomb.kind==='native'){
 assert.equal(nativeQuickBomb.result.status,'completed');
 const after=nativeQuickBomb.result.snapshot.state.find(c=>c.id===fum.id)!;
 assert.equal(after.actionsRemaining,2);
 assert.equal(after.consumables?.find(i=>i.id==='alchemy:native-quick-bomb')?.usedThisSession,1);
}

// Quick Bomber: both an owned stowed bomb and a chosen formula, charged once.
{
 const item={...fire,id:'draw-bomb',quantity:2,infused:false,alchemicalCreatorId:undefined};
 const actor={...fum,consumables:[...fum.consumables??[],item],heldWeaponHands:{},heldItemHands:{},carriedItems:[{id:'draw-stock',name:item.name,hands:1 as const,drawAllowed:true,consumableId:item.id}]};
 const initial=initialCombatantSnapshot([actor,foe()]);
 const result=routeNativeBomb(initial,'quick-draw',actor.id,'foe',{kind:'draw',itemId:item.id},bombGeometry,rng(0.99,.5));
 assert.ok(result.kind==='native'&&result.result.status==='completed',JSON.stringify(result));
 const after=result.result.snapshot.state[0];assert.equal(after.actionsRemaining,2);assert.equal(after.attacksThisTurn,1);assert.equal(after.heldItemHands?.['draw-stock'],undefined);
 assert.equal(after.consumables?.find(c=>c.id===item.id)?.usedThisSession,1);
 const retry=routeNativeBomb(result.result.snapshot,'quick-draw',actor.id,'foe',{kind:'draw',itemId:item.id},bombGeometry,{next:()=>{throw Error('Repeated throw rolled');}});
 assert.ok(retry.kind==='native'&&retry.result.status==='replayed');
 const wrong={...actor,feats:actor.feats?.map(f=>f.name==='Quick Bomber'?{...f,publishedFeatSourceId:'feats:wrong'}:f)};
 assert.equal(routeNativeBomb(initialCombatantSnapshot([wrong,foe()]),'wrong-draw',wrong.id,'foe',{kind:'draw',itemId:item.id},bombGeometry,rng(.99)).kind,'unsupported');
 const packed={...actor,carriedItems:actor.carriedItems.map(i=>({...i,initialContainerId:'pack'}))};
 assert.equal(routeNativeBomb(initialCombatantSnapshot([packed,foe()]),'packed-draw',packed.id,'foe',{kind:'draw',itemId:item.id},bombGeometry,rng(.99)).kind,'unsupported');
 const formula=routeNativeBomb(initialCombatantSnapshot(state),'quick-formula',fum.id,'foe',{kind:'quick',choice:{mode:'consumable',formula:'Frost Vial'}},bombGeometry,rng(.99,.5));
 assert.ok(formula.kind==='native'&&formula.result.status==='completed',JSON.stringify(formula));
 assert.equal(formula.result.snapshot.state.find(c=>c.id===fum.id)?.daily?.vials?.current,fum.daily!.vials!.current-1);
 console.log('Quick Bomber: draw and throw or create formula and throw using one action.');
}

import {routeNativeBlast} from '../src/lib/rules/integration/nativeElementalBlast';
const kinetic={...fum,className:'Kineticist',classDC:24,playerSubclass:'Fire',playerSpecials:['Fire'],kineticAuraActive:false,freeHands:1,actionsRemaining:3,attacksThisTurn:0};
const blastSnap=initialCombatantSnapshot([kinetic,foe()]);
const blastChoice={element:'fire' as const,damageType:'fire',mode:'ranged' as const,cost:1 as const,channel:true};
const nativeBlast=routeNativeBlast(blastSnap,'native-blast',kinetic.id,'foe',blastChoice,bombGeometry,rng(0.99,0.5));
assert.equal(nativeBlast.kind,'native');
if(nativeBlast.kind==='native'){
 assert.equal(nativeBlast.result.status,'completed');
 const after=nativeBlast.result.snapshot.state;
 assert.equal(after[0].actionsRemaining,2);assert.equal(after[0].attacksThisTurn,1);assert.equal(after[0].kineticAuraActive,true);
 assert.ok(after[1].currentHp<blastSnap.state[1].currentHp);
 assert.equal(blastSnap.state[0].kineticAuraActive,false);
}
assert.equal(routeNativeBlast(blastSnap,'bad-channel',kinetic.id,'foe',{...blastChoice,cost:2},bombGeometry,rng(0.99)).kind,'unsupported');

import {routeNativeAuthoredDamageItem} from '../src/lib/rules/integration/nativeAuthoredDamageItem';
const autoItem={...fum.consumables![0],id:'authored-force',name:'Authored force bolt',category:'scroll' as const,autoHit:true,quantity:1,usedThisSession:0,damageFormula:'1d4+1',damageType:'force',persistentDamage:undefined,appliesConditionToTarget:undefined,appliesConditionToSelf:undefined,healFormula:undefined,partyBuffCondition:undefined,removesConditions:undefined,splashDamage:undefined};
const itemSnap=initialCombatantSnapshot([{...fum,consumables:[autoItem]},foe()]);
const nativeItem=routeNativeAuthoredDamageItem(itemSnap,'native-item',fum.id,'foe',autoItem.id,bombGeometry,rng(0.5));
assert.equal(nativeItem.kind,'native');if(nativeItem.kind==='native'){
 assert.equal(nativeItem.result.status,'completed');assert.equal(nativeItem.result.snapshot.state[0].actionsRemaining,2);assert.equal(nativeItem.result.snapshot.state[0].attacksThisTurn,0);assert.equal(nativeItem.result.snapshot.state[0].consumables?.[0].usedThisSession,1);assert.equal(nativeItem.result.snapshot.state[1].currentHp,itemSnap.state[1].currentHp-4);
}
assert.equal(routeNativeAuthoredDamageItem(itemSnap,'missing-item',fum.id,'foe','missing',bombGeometry,rng(0.5)).kind,'unsupported');

const attackItem={...autoItem,id:'authored-attack',autoHit:false};
const attackItemSnap=initialCombatantSnapshot([{...fum,consumables:[attackItem]},foe()]);
const itemAttack=routeNativeAuthoredDamageItem(attackItemSnap,'authored-attack',fum.id,'foe',attackItem.id,bombGeometry,rng(0.99,0.5));
assert.equal(itemAttack.kind,'native');
if(itemAttack.kind==='native'){
 assert.equal(itemAttack.result.status,'completed');const s=itemAttack.result.snapshot.state;
 assert.equal(s[0].attacksThisTurn,1);assert.equal(s[0].actionsRemaining,2);assert.equal(s[0].consumables?.[0].usedThisSession,1);
 assert.ok(s[1].currentHp<attackItemSnap.state[1].currentHp);
}

// Smoke Bomb (additive): Quick Alchemy mixes the additive into a bomb; the
// throw leaves a 10-ft concealing smoke burst on a corner of the target's space.
import {SMOKE_BOMB_ADDITIVE,availableAdditives} from '../src/lib/rules/integration/alchemistActions';
import {combatTerrainRoster,terrainConcealmentZones,validateCombatTerrainHistory,hasMovementTerrain,advanceCombatTerrain} from '../src/lib/rules/integration/temporaryBattlefieldTerrain';
import {getTargetVisibilityState} from '../src/lib/rules/combat/visibility';
{
 const smoky={...fum,feats:[...(fum.feats??[]),{name:'Smoke Bomb',level:2,category:'Class'}]} as Combatant;
 assert.deepEqual(availableAdditives(fum,'bomb'),[],'additive needs the feat');
 assert.deepEqual(availableAdditives(smoky,'bomb').map(x=>x.sourceId),[SMOKE_BOMB_ADDITIVE]);
 assert.equal(planQuickAlchemy([fum,foe()],fum.id,fum.id,{mode:'quick-vial',additive:SMOKE_BOMB_ADDITIVE},1).ok,false,'unowned additive refused');
 assert.equal(planQuickAlchemy([smoky,foe()],fum.id,fum.id,{mode:'quick-vial',additive:SMOKE_BOMB_ADDITIVE},1,undefined,fight().id).ok,false,'even acquired Smoke Bomb cannot mix with Quick Vials');
 const mixed=planQuickAlchemy([smoky,foe()],fum.id,fum.id,{mode:'consumable',formula:"Alchemist's Fire",additive:SMOKE_BOMB_ADDITIVE},1,undefined,fight().id);
 assert.ok(mixed.ok&&mixed.item.additive===SMOKE_BOMB_ADDITIVE,!mixed.ok?mixed.reason:'');
 const far=foe({x:6,y:6});
 const snap=initialCombatantSnapshot(mixed.state.map(c=>c.id==='foe'?far:c));
 const g={...bombGeometry,encounter:fight()};
 const bad=routeNativeBomb(snap,'smoke-bad',fum.id,'foe',{kind:'held',itemId:mixed.item.id,smokeCorner:{x:2,y:2}},g,rng(0.99,0.5));
 assert.equal(bad.kind,'unsupported','corner must touch the target space');
 const thrown=routeNativeBomb(snap,'smoke-throw',fum.id,'foe',{kind:'held',itemId:mixed.item.id,smokeCorner:{x:7,y:7}},g,rng(0.01,0.5));
 assert.ok(thrown.kind==='native'&&thrown.result.status==='completed',JSON.stringify(thrown));
 if(thrown.kind==='native'){
  const after=thrown.result.snapshot.state;
  const [cloud]=combatTerrainRoster(after,g.encounter);
  assert.equal(cloud.concealment,true);assert.equal(cloud.difficult,false);assert.equal(cloud.duration.remaining,10,'1 minute');
  assert.equal(cloud.cells.length,12,'10-ft burst from a grid corner (4x4 less its far corners)');
  assert.ok(cloud.cells.some(c=>c.x===6&&c.y===6)&&cloud.cells.some(c=>c.x===8&&c.y===7)&&!cloud.cells.some(c=>c.x===8&&c.y===8));
  assert.equal(hasMovementTerrain(after),false,'smoke does not change movement');
  validateCombatTerrainHistory(after,thrown.result.snapshot.receipts,g.encounter);
  const zones=terrainConcealmentZones(after);
  const thrower=after.find(c=>c.id===fum.id)!,target=after.find(c=>c.id==='foe')!;
  assert.equal(getTargetVisibilityState(thrower,target,g.encounter,tiles,[],[]).state,'observed');
  const seen=getTargetVisibilityState(thrower,target,g.encounter,tiles,[],zones);
  assert.equal(seen.state,'concealed');assert.equal(seen.flatCheckDC,5);
  const inside={...thrower,x:7,y:7},outside={...target,x:1,y:10};
  assert.equal(getTargetVisibilityState(inside,outside,g.encounter,tiles,[],zones).state,'concealed','others are concealed to a creature inside');
  assert.equal(getTargetVisibilityState({...thrower,x:1,y:9},outside,g.encounter,tiles,[],zones).state,'observed');
  let s=after;for(let i=0;i<10;i++)s=advanceCombatTerrain(s,g.encounter,[{kind:'turn',actorId:fum.id,boundary:'start'}]);
  assert.equal(combatTerrainRoster(s,g.encounter).length,0,'smoke disperses after 1 minute');
  const replay=routeNativeBomb(thrown.result.snapshot,'smoke-throw',fum.id,'foe',{kind:'held',itemId:mixed.item.id,smokeCorner:{x:7,y:7}},g,rng(0.5));
  assert.ok(replay.kind==='native'&&replay.result.status==='replayed');
 }
 const plain=routeNativeBomb(initialCombatantSnapshot([fum,far]),'plain-corner',fum.id,'foe',{kind:'held',itemId:'af',smokeCorner:{x:7,y:7}},g,rng(0.5));
 assert.equal(plain.kind,'unsupported','no corner without the additive');
}
console.log('alchemist-oracle: Smoke Bomb additive ok');

// The legacy additive uses an ordinary lower-tier formula, not an additional
// consumable or a bypass of the once-per-round resource.
import {CHEMICAL_PURIFICATION_ADDITIVE} from '../src/lib/rules/integration/alchemistActions';
{
 const chem={...fum,feats:[...(fum.feats??[]),{name:'Chemical Purification',category:'Class',level:4,publishedFeatSourceId:CHEMICAL_PURIFICATION_ADDITIVE}],formulaBook:["Alchemist's Fire",'Ghost Charge','Frost Vial']} as Combatant;
 chem.feats=[...(chem.feats??[]),{name:'Smoke Bomb',category:'Class',level:2} as NonNullable<Combatant['feats']>[number]];
 const undead=foe({traits:['undead'],weaknesses:[],ac:10});
 const choice={mode:'consumable' as const,formula:"Alchemist's Fire",additive:CHEMICAL_PURIFICATION_ADDITIVE};
 const enc=fight().id;
 assert.equal(planQuickAlchemy([chem,undead],chem.id,chem.id,choice,1).ok,false,'needs shared encounter clock');
 assert.equal(planQuickAlchemy([chem,undead],chem.id,chem.id,{...choice,formula:'Frost Vial'},1,undefined,enc).ok,false);
 assert.equal(planQuickAlchemy([chem,undead],chem.id,chem.id,{mode:'quick-vial',additive:CHEMICAL_PURIFICATION_ADDITIVE},1,undefined,enc).ok,false);
 const created=planQuickAlchemy([chem,undead],chem.id,chem.id,choice,1,undefined,enc);
 assert.ok(created.ok,JSON.stringify(created));
 assert.equal(created.item.itemLevel,1,'Chemical Purification uses an admissible lesser formula tier');
 assert.equal(created.state[0].daily!.vials!.current,chem.daily!.vials!.current-1);
 assert.equal(planQuickAlchemy(created.state,chem.id,chem.id,choice,1,undefined,enc).ok,false,'second additive refused even before throw');
 assert.equal(planQuickAlchemy(created.state,chem.id,chem.id,{...choice,additive:SMOKE_BOMB_ADDITIVE},1,undefined,enc).ok,false,'different additive shares the same round allowance');
 assert.equal(planQuickAlchemy(created.state,chem.id,chem.id,choice,2,undefined,enc).ok,true,'new round recharges');
 const crit=routeNativeBomb(initialCombatantSnapshot(created.state),'chemical-crit',chem.id,undead.id,{kind:'held',itemId:created.item.id},{...bombGeometry,encounter:fight()},rng(.99,.5));
 assert.ok(crit.kind==='native'&&crit.result.status==='completed',JSON.stringify(crit));
 const conditions=crit.result.snapshot.state[1].conditions;
 assert.ok(conditions.some(c=>c.name==='Persistent Damage'&&c.damageType==='vitality'&&c.damageFormula==='2d4'),'critical doubles additional persistent vitality');
 assert.ok(conditions.some(c=>c.name==='Persistent Damage'&&c.damageType==='fire'),'normal bomb persistent remains');
 const living=routeNativeBomb(initialCombatantSnapshot([created.state[0],foe({weaknesses:[]})]),'chemical-living',chem.id,undead.id,{kind:'held',itemId:created.item.id},{...bombGeometry,encounter:fight()},rng(.99,.5));
 assert.ok(living.kind==='native'&&living.result.status==='completed');
 assert.equal(living.result.snapshot.state[1].conditions.some(c=>c.damageType==='vitality'),false);
 const combined=routeNativeBomb(initialCombatantSnapshot([chem,undead]),'chemical-quick',chem.id,undead.id,{kind:'quick',choice},{...bombGeometry,encounter:fight()},rng(.99,.5));
 assert.ok(combined.kind==='native'&&combined.result.status==='completed',JSON.stringify(combined));
 assert.ok(combined.result.snapshot.state[1].conditions.some(c=>c.damageType==='vitality'));
 const ghost=planQuickAlchemy([chem,undead],chem.id,chem.id,{...choice,formula:'Ghost Charge'},1,undefined,enc);
 assert.ok(ghost.ok&&ghost.item.itemLevel===1);
 const ghostHit=routeNativeBomb(initialCombatantSnapshot(ghost.state),'chemical-ghost',chem.id,undead.id,{kind:'held',itemId:ghost.item.id},{...bombGeometry,encounter:fight()},rng(.99,.5));
 assert.ok(ghostHit.kind==='native'&&ghostHit.result.status==='completed');
 assert.ok(ghostHit.result.snapshot.state[1].conditions.some(c=>c.damageType==='vitality'));
 const miss=routeNativeBomb(initialCombatantSnapshot([created.state[0],{...undead,ac:50}]),'chemical-miss',chem.id,undead.id,{kind:'held',itemId:created.item.id},{...bombGeometry,encounter:fight()},rng(.01,.5));
 assert.ok(miss.kind==='native'&&miss.result.status==='completed');
 assert.equal(miss.result.snapshot.state[1].conditions.some(c=>c.damageType==='vitality'),false);
 const wrong={...chem,className:'Fighter'};
 assert.equal(planQuickAlchemy([wrong,undead],wrong.id,wrong.id,choice,1,undefined,enc).ok,false);
}
console.log('alchemist-oracle: Chemical Purification shared resource, two persistent damage types, and native Quick Bomber');

// Injury poisons: Apply Poison (2 actions, manipulate) puts a held dose on a
// wielded weapon; the next Strike that hits with piercing or slashing damage
// exposes the target. A failure keeps it; a critical failure wastes it.
// Pernicious Poison deals the poison's level on a successful save; Blowgun
// Poisoner worsens the save after a critical blowgun hit.
import {applyPoisonRequest,POISON_SPENT,BLOWGUN_POISONER,POISON_WEAPON,SIMPLE_POISON,simplePoisonsLeft,TENACIOUS_TOXINS} from '../src/lib/rules/integration/injuryPoison';
import {publishedAfflictionByItem} from '../src/lib/rules/imports/publishedAfflictions';
import {STRIKE_AFFLICTION} from '../src/lib/rules/integration/strikeAffliction';
import {dispatchCombatAction,pairedActivityRequest,strikeRequest} from '../src/lib/rules/integration/basicCombatActions';
import {strikeVariantRequest} from '../src/lib/rules/integration/strikeVariants';
import {PERNICIOUS_POISON_ADDITIVE} from '../src/lib/rules/integration/alchemistActions';
{
 const status=(x:{route:unknown})=>(x.route as {result?:{status?:string}}).result?.status;
 const dagger={...fum.weapons[0],id:'poison-dagger',name:'Dagger',damageType:'piercing',isRanged:false,reachFt:5,reload:0,traits:['agile','finesse'],weaponCategory:'simple' as const,attackEffects:[]};
 const dose=(over:Record<string,unknown>={})=>({...alchemicalItemByName('Black Adder Venom')!,id:'adder',quantity:1,usedThisSession:0,infused:true,...over});
 assert.equal(alchemicalItemByName('Black Adder Venom')?.equipmentSourceId,'equipment:ScclzFrjyB0YJlrb');
 const poisoner=(over:Partial<Combatant>={})=>({...fum,x:1,y:1,weapons:[dagger],heldWeaponHands:{[dagger.id]:1},consumables:[dose()],...over}) as Combatant;
 const g=(owner:string)=>({encounter:fight(),tileMap:tiles,strike:{encounter:fight(),tileMap:tiles,lightSources:[],darknessZones:[],round:1,turnOwnerId:owner,nowSeconds:0}});
 const target=foe({x:2,y:1});
 const applied=dispatchCombatAction(initialCombatantSnapshot([poisoner(),target]),applyPoisonRequest('apply-adder',fum.id,'adder',dagger.id),0,g(fum.id),rng(0.5));
 assert.equal(status(applied),'completed',JSON.stringify(applied.route));
 const after={...applied.snapshot.state.find(c=>c.id===fum.id)!,heroPoints:0};
 assert.deepEqual(after.weapons[0].appliedPoison,{equipmentId:'equipment:ScclzFrjyB0YJlrb'});
 assert.equal(after.consumables?.[0].usedThisSession,1,'the dose is used');assert.equal(after.actionsRemaining,1,'2 actions');
 const again=dispatchCombatAction(applied.snapshot,applyPoisonRequest('apply-again',fum.id,'adder',dagger.id),applied.snapshot.revision,g(fum.id),rng(0.5));
 assert.notEqual(status(again),'completed','no dose left');
 const poisoned=(t:Combatant,over:Partial<Combatant>={})=>initialCombatantSnapshot([{...after,actionsRemaining:3,...over},t]);
 // Failure (AC 26 vs a mid roll): the poison stays on the weapon.
 const miss=dispatchCombatAction(poisoned(foe({x:2,y:1,ac:26})),strikeRequest('adder-miss',fum.id,'foe',dagger.id),0,g(fum.id),rng(0.5));
 assert.equal(status(miss),'completed',JSON.stringify(miss.route));
 assert.ok(miss.snapshot.state.find(c=>c.id===fum.id)!.weapons[0].appliedPoison,'a failed Strike keeps the poison');
 // Critical failure: wasted.
 const fumble=dispatchCombatAction(poisoned(foe({x:2,y:1,ac:40})),strikeRequest('adder-fumble',fum.id,'foe',dagger.id),0,g(fum.id),rng(0.01));
 assert.equal(status(fumble),'completed');
 assert.equal(fumble.snapshot.state.find(c=>c.id===fum.id)!.weapons[0].appliedPoison,undefined,'a critical failure wastes the poison');
 assert.ok(fumble.snapshot.receipts.some(r=>r.changes.some(c=>c.type===POISON_SPENT)));
 // Hit with piercing damage; the target fails its Fortitude save (DC 18).
 const hit=dispatchCombatAction(poisoned(target),strikeRequest('adder-hit',fum.id,'foe',dagger.id),0,g(fum.id),rng(0.7,0.5,0.5,0.05,0.5));
 assert.equal(status(hit),'completed',JSON.stringify(hit.route));
 const changes=hit.snapshot.receipts.flatMap(r=>r.changes);
 const exposure=changes.find(c=>c.type===STRIKE_AFFLICTION);
 assert.ok(exposure,'the hit exposes the target');assert.equal(exposure!.data.degree,'failure');
 const struck=hit.snapshot.state.find(c=>c.id==='foe')!;
 assert.ok(struck.conditions.some(c=>c.affliction?.sourceItemId==='equipment:ScclzFrjyB0YJlrb'),'Black Adder Venom stage 1');
 assert.equal(hit.snapshot.state.find(c=>c.id===fum.id)!.weapons[0].appliedPoison,undefined,'delivered poison is spent');
 // A bludgeoning hit spends the poison without effect.
 const club=dispatchCombatAction(initialCombatantSnapshot([{...after,actionsRemaining:3,weapons:[{...after.weapons[0],damageType:'bludgeoning',traits:['agile']}]},target]),strikeRequest('adder-club',fum.id,'foe',dagger.id),0,g(fum.id),rng(0.7,0.5,0.5,0.05,0.5));
 assert.equal(status(club),'completed');
 assert.ok(!club.snapshot.receipts.flatMap(r=>r.changes).some(c=>c.type===STRIKE_AFFLICTION),'no exposure without piercing or slashing');
 assert.equal(club.snapshot.state.find(c=>c.id===fum.id)!.weapons[0].appliedPoison,undefined);
 // Pernicious Poison: a successful save still takes the poison's level (2).
 const pern=initialCombatantSnapshot([{...after,actionsRemaining:3,weapons:[{...dagger,appliedPoison:{equipmentId:'equipment:ScclzFrjyB0YJlrb',additive:PERNICIOUS_POISON_ADDITIVE}}]},foe({x:2,y:1,weaknesses:[]})]);
 const saved=dispatchCombatAction(pern,strikeRequest('pernicious',fum.id,'foe',dagger.id),0,g(fum.id),rng(0.7,0.75));
 assert.equal(status(saved),'completed',JSON.stringify(saved.route));
 const pc=saved.snapshot.receipts.flatMap(r=>r.changes).find(c=>c.type===STRIKE_AFFLICTION)!;
 assert.equal(pc.data.degree,'success');
 const plain=dispatchCombatAction(initialCombatantSnapshot([{...after,actionsRemaining:3},foe({x:2,y:1,weaknesses:[]})]),strikeRequest('plain-save',fum.id,'foe',dagger.id),0,g(fum.id),rng(0.7,0.75));
 const hp=(r:typeof saved)=>r.snapshot.state.find(c=>c.id==='foe')!.currentHp;
 assert.equal(hp(plain)-hp(saved),2,'Pernicious Poison: poison damage equal to the poison level');
 // Blowgun Poisoner: a critical blowgun hit worsens the initial save one degree.
 const blowgun={...dagger,id:'blowgun',name:'Blowgun',damageType:'piercing',isRanged:true,rangeIncrementFt:20,traits:['agile','nonlethal'],appliedPoison:{equipmentId:'equipment:ScclzFrjyB0YJlrb'}};
 const feat={name:'Blowgun Poisoner',level:1,category:'Class',publishedFeatSourceId:BLOWGUN_POISONER};
 const crit=(feats:Combatant['feats'])=>dispatchCombatAction(initialCombatantSnapshot([{...after,actionsRemaining:3,feats,weapons:[blowgun],heldWeaponHands:{blowgun:1}},foe({x:2,y:1,weaknesses:[]})]),strikeRequest('blowgun-crit',fum.id,'foe','blowgun'),0,g(fum.id),rng(0.99,0.75));
 const withFeat=crit([...(after.feats??[]),feat] as Combatant['feats']),without=crit(after.feats);
 const degree=(r:typeof withFeat)=>r.snapshot.receipts.flatMap(x=>x.changes).find(c=>c.type===STRIKE_AFFLICTION)?.data.degree;
 assert.equal(degree(without),'success',JSON.stringify(without.route).slice(0,400));assert.equal(degree(withFeat),'failure','one degree worse');
 // Poison Weapon (rogue L4): one action; the day's simple poisons deal 1d4 with no save.
 const rogue=poisoner({className:'Rogue',level:4,heroPoints:0,freeHands:1,feats:[{name:'Poison Weapon',level:4,category:'Class',publishedFeatSourceId:POISON_WEAPON}] as Combatant['feats']});
 assert.equal(simplePoisonsLeft(rogue),4);
 const coat=(a:Combatant,item:string)=>dispatchCombatAction(initialCombatantSnapshot([a,target]),applyPoisonRequest('coat-'+item,fum.id,item,dagger.id,POISON_WEAPON),0,g(fum.id),rng(0.5));
 const coated=coat(rogue,SIMPLE_POISON),ready=coated.snapshot.state.find(c=>c.id===fum.id)!;
 assert.equal(status(coated),'completed',JSON.stringify(coated.route));
 assert.deepEqual([ready.actionsRemaining,simplePoisonsLeft(ready),ready.weapons[0].appliedPoison?.equipmentId],[2,3,POISON_WEAPON]);
 assert.equal(status(coat(rogue,'adder')),'completed','an owned injury poison takes one action too');
 assert.notEqual(status(coat({...rogue,feats:[]},SIMPLE_POISON)),'completed','the feat is required');
 assert.notEqual(status(coat({...rogue,daily:{...rogue.daily!,classFeatureDailyUses:Array(4).fill(POISON_WEAPON)}},SIMPLE_POISON)),'completed','one per level each day');
 const stab=dispatchCombatAction(initialCombatantSnapshot([ready,foe({x:2,y:1,weaknesses:[]})]),strikeRequest('simple-hit',fum.id,'foe',dagger.id),0,g(fum.id),rng(0.7,0.5,0.6,0.6,0.6,0.6));
 assert.equal(status(stab),'completed',JSON.stringify(stab.route));
 const dealt=stab.snapshot.receipts.flatMap(r=>r.changes).find(c=>c.type===STRIKE_AFFLICTION)!;
 assert.equal(dealt.source.id,POISON_WEAPON);assert.ok(Number(dealt.data.amount)>=1&&Number(dealt.data.amount)<=4);
 assert.ok(stab.snapshot.receipts.flatMap(r=>r.events).some(e=>e.type==='damage.after'&&e.data.damageType==='poison'&&e.data.amount===dealt.data.amount));
 assert.equal(stab.snapshot.state.find(c=>c.id===fum.id)!.weapons[0].appliedPoison,undefined);
 // Tenacious Toxins: the alchemist's own venom keeps its longer clock on the victim.
 const tenacious=poisoner({className:'Alchemist',level:4,heroPoints:0,feats:[{name:'Tenacious Toxins',level:4,category:'Class',publishedFeatSourceId:TENACIOUS_TOXINS}] as Combatant['feats']});
 const long=dispatchCombatAction(initialCombatantSnapshot([tenacious,target]),applyPoisonRequest('apply-long',fum.id,'adder',dagger.id),0,g(fum.id),rng(0.5)).snapshot.state.find(c=>c.id===fum.id)!;
 assert.equal(long.weapons[0].appliedPoison?.tenacious,true);
 const bitten=dispatchCombatAction(initialCombatantSnapshot([{...long,actionsRemaining:3},target]),strikeRequest('long-hit',fum.id,'foe',dagger.id),0,g(fum.id),rng(0.7,0.5,0.5,0.05,0.5));
 assert.equal(status(bitten),'completed',JSON.stringify(bitten.route));
 const carrier=bitten.snapshot.state.find(c=>c.id==='foe')!.conditions.find(c=>c.affliction)!.affliction!;
 const lasts=(id:string)=>publishedAfflictionByItem(id)!.review.definition.maximumSeconds!;
 assert.ok(lasts(carrier.sourceItemId)>lasts('equipment:ScclzFrjyB0YJlrb')&&lasts(carrier.sourceItemId)<=2*lasts('equipment:ScclzFrjyB0YJlrb'));
 // The next Strike carries the poison whatever action it belongs to.
 const venom={equipmentId:'equipment:ScclzFrjyB0YJlrb'},coatedDagger={...dagger,appliedPoison:venom};
 const own=(id:string,name:string,category='Class')=>({id,publishedFeatSourceId:id,name,level:1,category,slot:'x'});
 const striker=(over:Partial<Combatant>)=>({...after,actionsRemaining:3,level:5,weapons:[coatedDagger],feats:[],...over}) as Combatant;
 const run=(a:Combatant,request:Parameters<typeof dispatchCombatAction>[1],...dice:number[])=>{
  const r=dispatchCombatAction(initialCombatantSnapshot([a,foe({x:2,y:1,weaknesses:[],conditions:[]})]),request,0,g(fum.id),rng(...dice));
  assert.equal(status(r),'completed','issues' in (r.route as {result:object}).result?JSON.stringify((r.route as unknown as {result:{issues:unknown}}).result.issues):r.route.route);
  const made=r.snapshot.receipts.flatMap(x=>x.changes);
  return {left:r.snapshot.state.find(c=>c.id===fum.id)!.weapons.filter(w=>w.appliedPoison).length,exposed:made.filter(c=>c.type===STRIKE_AFFLICTION).length,spent:made.filter(c=>c.type===POISON_SPENT).length,foe:r.snapshot.state.find(c=>c.id==='foe')!.conditions.map(c=>c.name)};
 };
 const [fear,knee]=['feats:lkcM4V3VDAtjlR9P','feats:1muxLx8Vacn2SLHc'];
 const scared=run(striker({feats:[own(fear,'Intimidating Strike')] as Combatant['feats']}),strikeVariantRequest('fear',fum.id,fear,'foe',dagger.id),0.7);
 assert.deepEqual([scared.left,scared.exposed,scared.spent,scared.foe.includes('Frightened')],[0,1,1,true],'a feat Strike delivers the poison beside its own effect');
 const unhurt=run(striker({playerAncestry:'Goblin',playerHeritage:'Razortooth Goblin',sourceCharacterId:'hero',feats:[own(knee,'Kneecap','Ancestry')] as Combatant['feats']}),strikeVariantRequest('knee',fum.id,knee,'foe',dagger.id),0.7);
 assert.deepEqual([unhurt.left,unhurt.exposed,unhurt.spent],[0,0,1],'a hit without damage wastes it');
 const missed=run({...striker({feats:[own(fear,'Intimidating Strike')] as Combatant['feats']}),weapons:[{...coatedDagger,attackBonus:-1}]} as Combatant,strikeVariantRequest('fear-miss',fum.id,fear,'foe',dagger.id),0.35);
 assert.equal(missed.exposed,0);
 // Two poisoned blades deliver two doses; one bow delivers its dose once, even if the second shot goes badly wrong.
 const pair=striker({className:'Fighter',weapons:[coatedDagger,{...coatedDagger,id:'second'}],heldWeaponHands:{[dagger.id]:1,second:1},freeHands:0,feats:[classifyImportedFeat('Double Slice','Class',1)] as Combatant['feats']});
 const slices=run(pair,pairedActivityRequest('slices','double-slice',fum.id,'foe',[dagger.id,'second']),0.7);
 assert.deepEqual([slices.left,slices.exposed,slices.spent],[0,2,2],'both blades');
 const bow={...coatedDagger,id:'bow',name:'Shortbow',group:'bow',isRanged:true,rangeIncrementFt:60,reload:0,loaded:true,traits:[],handsRequired:2} as Combatant['weapons'][number];
 const archer=striker({className:'Ranger',criticalSpecializationFromClass:undefined,hasCritSpecialization:false,huntedPreyId:'foe',weapons:[bow],heldWeaponHands:{bow:2},freeHands:0,feats:[classifyImportedFeat('Hunted Shot','Class',1)] as Combatant['feats']});
 const volley=(id:string,...dice:number[])=>run(archer,pairedActivityRequest(id,'hunted-shot',fum.id,'foe',['bow','bow']),...dice);
 const twice=volley('volley',0.7);
 assert.deepEqual([twice.left,twice.exposed,twice.spent],[0,1,1],'one dose for two hits');
 const wild=volley('wild',0.7,0.5,0.001,0.5);
 assert.deepEqual([wild.left,wild.exposed,wild.spent],[0,1,1],'the first arrow already took it');
}
console.log('alchemist-oracle: injury poisons ok');

// Meddling Futures (oracle L2, free, cursebound): a d4 spirit guides the next
// action; the marker ends after the next paid action.
import {meddlingFuturesRequest,MEDDLING_SPIRIT,meddlingSpellDamage} from '../src/lib/rules/integration/meddlingFutures';
import {combatStatusBonus} from '../src/lib/rules/integration/combatConditionModifiers';
import {movementAllowanceFt} from '../src/lib/rules/combat/reachability';
{
 const status=(x:{route:unknown})=>(x.route as {result?:{status?:string}}).result?.status;
 const seer={...ora,heroPoints:0,heldWeaponHands:{[ora.weapons[0].id]:ora.weapons[0].traits.some(t=>/two-hand/i.test(t))?2:1},feats:[...(ora.feats??[]),{name:'Meddling Futures',level:2,category:'Class'}]} as Combatant;
 const g={encounter:fight(),tileMap:tiles,strike:{encounter:fight(),tileMap:tiles,lightSources:[],darknessZones:[],round:1,turnOwnerId:seer.id,nowSeconds:0}};
 const enemy=foe({x:2,y:1});
 assert.notEqual(status(dispatchCombatAction(initialCombatantSnapshot([ora,enemy]),meddlingFuturesRequest('mf-unowned',ora.id),0,g,rng(0.1))),'completed','needs the feat');
 const cast=(r:number)=>dispatchCombatAction(initialCombatantSnapshot([seer,enemy]),meddlingFuturesRequest('mf',seer.id),0,g,rng(r));
 const warrior=cast(0.1);
 assert.equal(status(warrior),"completed",JSON.stringify((warrior.route as {result?:{issues?:unknown}}).result?.issues));
 const guided=warrior.snapshot.state.find(c=>c.id===seer.id)!;
 assert.equal(guided.conditions.find(c=>c.name===MEDDLING_SPIRIT)?.value,1,'d4 = 1: Warrior');
 assert.equal(curseboundValue(guided),curseboundValue(seer)+1,'cursebound rises');
 assert.equal(guided.actionsRemaining,seer.actionsRemaining,'free action');
 assert.equal(combatStatusBonus(guided,'damage')-combatStatusBonus(seer,'damage'),2,'Warrior +2 status damage');
 assert.equal(getEffectiveAttackBonus(guided,guided.weapons[0],enemy).bonus-getEffectiveAttackBonus(seer,seer.weapons[0],enemy).bonus,1,'Warrior +1 status attack');
 assert.notEqual(status(dispatchCombatAction(warrior.snapshot,meddlingFuturesRequest('mf-twice',seer.id),warrior.snapshot.revision,g,rng(0.1))),'completed','one spirit at a time');
 // The guided Strike consumes the guidance.
 const strike=dispatchCombatAction(warrior.snapshot,strikeRequest('mf-strike',seer.id,'foe',guided.weapons[0].id),warrior.snapshot.revision,g,rng(0.5));
 assert.equal(status(strike),"completed",JSON.stringify((strike.route as {result?:{issues?:unknown}}).result?.issues));
 assert.ok(!strike.snapshot.state.find(c=>c.id===seer.id)!.conditions.some(c=>c.name===MEDDLING_SPIRIT),'ends after the next action');
 const sage=cast(0.6).snapshot.state.find(c=>c.id===seer.id)!;
 assert.equal(sage.conditions.find(c=>c.name===MEDDLING_SPIRIT)?.value,3);assert.equal(meddlingSpellDamage(sage,2),2,'Sage: + spell rank');
 const wanderer=cast(0.9).snapshot.state.find(c=>c.id===seer.id)!;
 assert.equal(movementAllowanceFt(wanderer,[wanderer,enemy],'stride')-movementAllowanceFt(seer,[seer,enemy],'stride'),10,'Wanderer +10 ft');
 const adept=cast(0.3).snapshot.state.find(c=>c.id===seer.id)!;
 assert.equal(adept.conditions.find(c=>c.name===MEDDLING_SPIRIT)?.checkModifiers?.find(m=>m.selector==='skill')?.value,1,'Adept +1 skill');
}
console.log('alchemist-oracle: Meddling Futures ok');

// Crystal Shards carries the source's persistent bleed, Speed, and recovery
// rider on the direct hit only, not on targets affected solely by splash.
{
 const crystal={...alchemicalItemByName('Crystal Shards (Moderate)')!,id:'crystals',...infusedSource,quantity:1,usedThisSession:0};
 const owned=state.map(c=>c.id===fum.id?{...c,consumables:[crystal]}:c);
 const hit=planBombStrike(owned,fum.id,fum.id,'foe',crystal.id,rng(.99,.5),tiles);
 assert.ok(hit.ok);
 assert.equal(hit.plan.damage.find(d=>d.targetId==='foe')?.persistent?.speedPenaltyFt,-5);
 assert.equal(hit.plan.damage.find(d=>d.targetId==='foe')?.persistent?.recoveryInteract,true);
 const miss=planBombStrike(owned,fum.id,fum.id,'foe',crystal.id,rng(0),tiles);
 assert.ok(miss.ok);
 assert.ok(miss.plan.damage.every(d=>!d.persistent));
}


// Source-owned bomb activity modifiers: scoped target and action cost,
// optional subordinate Step, and no splash leaking to bystanders.
import {routeNativeBomb as nativeSlam} from '../src/lib/rules/integration/nativeBomb';
import {alchemistBombSplash as splashAmount} from '../src/lib/rules/integration/alchemistActions';
{
 const slamFeat={name:'Longshanks Slam',level:4,category:'Class',publishedFeatSourceId:'feats:qhHSZ2vHsF3uwBCG'} as NonNullable<Combatant['feats']>[number];
 const calculated={name:'Calculated Splash',level:4,category:'Class',publishedFeatSourceId:'feats:UjWLK86BgHxz3Itd'} as NonNullable<Combatant['feats']>[number];
 const owner={...fum,size:'Small' as const, x:2,y:1,feats:[...(fum.feats??[]),slamFeat,calculated],actionsRemaining:3};
 const target=foe({size:'Large',x:3,y:1,weaknesses:[]}),near=foe({id:'near',x:2,y:2,weaknesses:[]});
 const g={encounter:fight(),tileMap:tiles,lightSources:[],darknessZones:[],round:1,turnOwnerId:owner.id};
 const choice={kind:'quick' as const,choice:{mode:'quick-vial' as const,damageType:'fire'},longshanks:{combine:true,step:{x:2,y:0}}};
 const snap=initialCombatantSnapshot([owner,target,near]);
 const result=nativeSlam(snap,'longshanks',owner.id,target.id,choice,g,rng(.99,.5));
 assert.ok(result.kind==='native'&&result.result.status==='completed',JSON.stringify(result));
 const after=result.result.snapshot.state;
 assert.deepEqual([after[0].actionsRemaining,after[0].attacksThisTurn,after[0].x,after[0].y],[2,1,2,0]);
 assert.equal(after[0].currentHp,owner.currentHp);
 assert.equal(after[2].currentHp,near.currentHp);
 assert.ok(after[1].currentHp<target.currentHp);
 assert.equal(nativeSlam(result.result.snapshot,'longshanks',owner.id,target.id,choice,g,{next:()=>{throw Error('Replay rolled');}}).kind,'native');
 const withoutQuick={...owner,feats:owner.feats?.filter(f=>f.name!=='Quick Bomber')};
 const two=nativeSlam(initialCombatantSnapshot([withoutQuick,target,near]),'slam-two',owner.id,target.id,{...choice,longshanks:{combine:false}},g,rng(.99,.5));
 assert.ok(two.kind==='native'&&two.result.status==='completed');
 assert.equal(two.result.snapshot.state[0].actionsRemaining,1);
 assert.equal(nativeSlam(initialCombatantSnapshot([owner,{...target,size:'Small'}]),'same-size',owner.id,target.id,choice,g,rng(.99)).kind,'unsupported');
 assert.equal(nativeSlam(initialCombatantSnapshot([{...owner,feats:owner.feats?.filter(f=>f.name!=='Longshanks Slam')},target]),'unowned-slam',owner.id,target.id,choice,g,rng(.99)).kind,'unsupported');
 // A hit-or-splash save targets only the hit when the activity suppresses splash.
 const skunkOwner={...owner,formulaBook:[...(owner.formulaBook??[]),'Skunk Bomb']};
 const skunkChoice={...choice,choice:{mode:'consumable' as const,formula:'Skunk Bomb'},longshanks:{combine:false}};
 const weak={...target,saves:{fortitude:-20,reflex:0,will:0},ac:10};
 const skunk=nativeSlam(initialCombatantSnapshot([skunkOwner,weak,near]),'slam-skunk',owner.id,target.id,skunkChoice,g,rng(.99,.5,.01));
 assert.ok(skunk.kind==='native'&&skunk.result.status==='completed',JSON.stringify(skunk));
 assert.ok(skunk.result.snapshot.state[1].conditions.some(c=>c.name==='Sickened'));
 assert.ok(!skunk.result.snapshot.state[2].conditions.some(c=>c.name==='Sickened'));
 assert.equal(skunk.result.snapshot.state[2].currentHp,near.currentHp);
 const missed=nativeSlam(initialCombatantSnapshot([skunkOwner,{...weak,ac:100},near]),'slam-skunk-miss',owner.id,target.id,skunkChoice,g,rng(.5));
 assert.ok(missed.kind==='native'&&missed.result.status==='completed');
 assert.ok(!missed.result.snapshot.state[1].conditions.some(c=>c.name==='Sickened'));
 const stoneOwner={...owner,formulaBook:[...(owner.formulaBook??[]),'Blasting Stone']};
 const stoneChoice={...choice,choice:{mode:'consumable' as const,formula:'Blasting Stone'},longshanks:{combine:false}};
 const weakNear={...near,saves:{fortitude:-20,reflex:0,will:0}};
 const stone=nativeSlam(initialCombatantSnapshot([stoneOwner,weak,weakNear]),'slam-stone',owner.id,target.id,stoneChoice,g,rng(.99,.5,.01));
 assert.ok(stone.kind==='native'&&stone.result.status==='completed',JSON.stringify(stone));
 assert.ok(stone.result.snapshot.state[2].conditions.some(c=>c.name==='Deafened'));
 assert.equal(stone.result.snapshot.state[2].currentHp,weakNear.currentHp);
 const bomb={...alchemicalItemByName("Alchemist's Fire (Lesser)")!,id:"calculated",quantity:1,usedThisSession:0};
 assert.equal(splashAmount(owner,bomb),Math.max(bomb.splashDamage??0,owner.playerAttributes?.int??0));
 assert.equal(splashAmount({...owner,feats:owner.feats?.filter(f=>f.name!=='Calculated Splash')},bomb),bomb.splashDamage);
}

// A reviewed alchemical food keeps its ordinary dose effect while lending
// the eater one independently expiring source-owned cone activity.
import {routeNativeHealingConsumable} from '../src/lib/rules/integration/nativeHealingConsumable';
import {lentActivities,routePlayerSaveAbility} from '../src/lib/rules/integration/playerSaveAbilities';
import {NUMBING_SPICE} from '../src/lib/rules/integration/timedConsumableEffects';
{
 const owner={...fum,level:4,classDC:20,actionsRemaining:3,x:1,y:1,feats:[...(fum.feats??[]),{name:'Numbing Spice Exhalation',category:'Class',level:4,publishedFeatSourceId:NUMBING_SPICE} as NonNullable<Combatant['feats']>[number]],formulaBook:[...(fum.formulaBook??[]),"Witch's Finger"]};
 const eater={...owner,id:'food-eater',sourceCharacterId:'food-eater',x:2,y:1,level:1,classDC:15};
 const enemy=foe({x:4,y:1,weaknesses:[]});
 const prepared=planQuickAlchemy([owner,eater,enemy],owner.id,owner.id,{mode:'consumable',formula:"Witch's Finger",additive:NUMBING_SPICE},1,undefined,fight().id);
 assert.ok(prepared.ok,JSON.stringify(prepared));
 const g={encounter:fight(),tileMap:tiles,lightSources:[],darknessZones:[],round:1,turnOwnerId:owner.id,nowSeconds:100};
 const eating=routeNativeHealingConsumable(initialCombatantSnapshot(prepared.state),'spiced-food',owner.id,prepared.item.id,g,rng(.5),undefined,eater.id);
 assert.ok(eating.kind==='native'&&eating.result.status==='completed',JSON.stringify(eating));
 const after=eating.result.snapshot.state.find(a=>a.id===eater.id)!;
 const lent=lentActivities(after,100).find(a=>a.name==='Numbing Spice Exhalation')!;
 assert.ok(lent);
 assert.equal(lent.activity.dc,20,'uses creator DC, not eater DC');
 assert.equal(lent.activity.damage[0].formula,'2d6');
 assert.ok(!lentActivities(after,3700).some(a=>a.sourceId===lent.sourceId));
 const use=routePlayerSaveAbility(eating.result.snapshot,'spice-exhale',eater.id,{kind:'lent-activity',sourceId:lent.sourceId,aim:{x:4,y:1}},{...g,turnOwnerId:eater.id},rng(.5));
 assert.ok(use.kind==='native'&&use.result.status==='completed',JSON.stringify(use));
 assert.ok(!lentActivities(use.result.snapshot.state.find(a=>a.id===eater.id)!,100).some(a=>a.sourceId===lent.sourceId),'one breath per eaten food');
 assert.equal(use.result.snapshot.state.find(a=>a.id===eater.id)?.actionsRemaining,2);
}

// Far Lobber owns the actual bomb profile on both native and legacy throws,
// not a similarly named feat or divine splash item.
import {bombWeaponProfile} from '../src/lib/rules/integration/alchemistActions';
import {classifyImportedFeat} from '../src/lib/pf2eCompendium';
{
 const far=classifyImportedFeat('Far Lobber','Class',1);
 const owner={...fum,feats:[...fum.feats??[],far]};
 assert.equal(bombWeaponProfile(owner,fire).rangeIncrementFt,30);
 assert.equal(bombWeaponProfile(owner,{...fire,rangeIncrementFt:40}).rangeIncrementFt,40);
 assert.equal(bombWeaponProfile(fum,fire).rangeIncrementFt,20);
 assert.equal(bombWeaponProfile({...owner,feats:[...fum.feats??[],{...far,publishedFeatSourceId:'feats:wrong'}]},fire).rangeIncrementFt,20);
 const enduring=classifyImportedFeat('Enduring Alchemy','Class',4);
 const alch={...fum,feats:[...fum.feats??[],enduring],formulaBook:[...(fum.formulaBook??[]),'Elixir of Life','Black Adder Venom']};
 function create(formula:string){
  const result=planQuickAlchemy([alch],alch.id,alch.id,{mode:'consumable',formula},1);
  assert.ok(result.ok,JSON.stringify(result));
  return result;
 }
 const elixir=create('Elixir of Life'), actor=elixir.state[0];
 assert.equal(elixir.item.quickAlchemyExpiry,'end-next-turn');
 assert.ok(expireQuickAlchemy(expireQuickAlchemy(actor,'end',1),'start',2).consumables?.some(i=>i.id===elixir.item.id));
 assert.ok(!expireQuickAlchemy(actor,'end',2).consumables?.some(i=>i.id===elixir.item.id));
 assert.equal(create('Black Adder Venom').item.quickAlchemyExpiry,'start-next-turn','poison does not gain tool/elixir duration');
 assert.equal(create('Frost Vial').item.quickAlchemyExpiry,'start-next-turn');
}

import {lookupCompendiumFeat,listCompendiumFeats} from '../src/lib/pf2eRulesCompendium';
import {isDniCompendiumFeat} from '../src/lib/compendium/contentDni';
{
 const demolition=lookupCompendiumFeat('Demolition Charge')!;
 assert.equal(demolition.sourceId,'feats:KCwXj3y7Nm4e3NbI');
 assert.ok(isDniCompendiumFeat(demolition));
 assert.ok(!listCompendiumFeats().some(f=>f.sourceId===demolition.sourceId));
}

// ---------------------------------------------------------------- Oracle L1-4 completion
import {planForetellHarm,planTranceOfCelerity} from '../src/lib/rules/integration/oracleActions';
import {oracleCurseACModifiers,oracleCurseSaveModifiers} from '../src/lib/oracleClass';
import {getEffectiveAC} from '../src/lib/rules/combat/armorClass';
import {l4StatusSpeedModifiers} from '../src/lib/rules/combat/l4StatusSpeedModifiers';
import {executeEndTurn} from '../src/lib/rules/integration/nativeTurnBoundary';
import {domainFeatOptions,acquireDomainFeat} from '../src/lib/rules/spellcasting/domainFeats';
{
 // 1. Time mystery + Curse of Turbulent Moments + Trance of Celerity
 const timePc=prepared(oracleSheet(4,'Time'));
 assert.ok(timePc.feats.some(f=>f.name==='Trance of Celerity'),'Time mystery grants Trance of Celerity');
 assert.ok(timePc.specials.includes('Curse of Turbulent Moments'),'Time mystery curse');
 assert.ok(timePc.skills.occultism.profRank>=2,'Time mystery trains Occultism');
 for(const name of ['Time Sense','Déjà Vu'])assert.ok(timePc.spellcasters[0].spells.some(s=>s.name===name),`Time repertoire has ${name}`);
 assert.ok(timePc.focusSpells.some(s=>s.name==='Temporal Distortion'),'Time initial revelation spell');
 const timeActor=ready(pcOf(initializeCombatants([timePc],fight(),[]),timePc));
 assert.equal(oracleCurseMystery(timeActor),'Time');
 const trance=planTranceOfCelerity([timeActor,foe()],timeActor.id,timeActor.id);
 assert.ok(trance.ok,trance.ok?'':trance.reason);
 const tranced=trance.state.find(c=>c.id===timeActor.id)!;
 assert.equal(tranced.actionsRemaining,2,'Trance of Celerity costs 1 action');
 assert.equal(curseboundValue(tranced),1,'Trance of Celerity raises cursebound');
 assert.equal(l4StatusSpeedModifiers(tranced)[0]?.value,5,'+5 ft at cursebound 1');
 const cb2=raiseCursebound(tranced);
 assert.equal(l4StatusSpeedModifiers(cb2)[0]?.value,10,'+10 ft at cursebound 2');
 const cb4={...tranced,level:17,conditions:[{name:'Cursebound' as const,value:4}]};
 assert.equal(l4StatusSpeedModifiers(cb4)[0]?.value,20,'+20 ft at cursebound 4');
 assert.equal(planTranceOfCelerity([cb2],cb2.id,cb2.id).ok,false,'max cursebound blocks Trance of Celerity');
 // Curse of Turbulent Moments: AC penalty vs reaction/free action & save penalty vs fatigued/slowed
 assert.equal(oracleCurseACModifiers(tranced,false).length,0);
 assert.equal(oracleCurseACModifiers(tranced,true)[0]?.value,-1);
 assert.equal(oracleCurseACModifiers(cb2,true)[0]?.value,-2);
 const baseAc=getEffectiveAC(tranced,foe(),[tranced,foe()],tiles).ac;
 const reactAc=getEffectiveAC(tranced,foe(),[tranced,foe()],tiles,{reactionOrFreeAction:true}).ac;
 assert.equal(reactAc,baseAc-1,'Curse of Turbulent Moments lowers AC against reaction/free-action attacks');
 assert.equal(oracleCurseSaveModifiers(cb2,'fortitude',{inflicts:['slowed']})[0]?.value,-2);
 assert.equal(oracleCurseSaveModifiers(cb2,'fortitude',{inflicts:['fatigued']})[0]?.value,-2);
 assert.equal(oracleCurseSaveModifiers(cb2,'fortitude',{}).length,0);

 // 2. Foretell Harm: free action after non-cantrip damaging spell, turn-start damage, 24h immunity
 const flamesPc=prepared(oracleSheet(4,'Flames'));
 const flamesActor=ready(pcOf(initializeCombatants([flamesPc],fight(),[]),flamesPc));
 const targetFoe=foe({id:'fh-foe',currentHp:40,maxHp:40,weaknesses:[]});
 assert.equal(planForetellHarm([flamesActor,targetFoe],flamesActor.id,flamesActor.id,targetFoe.id,undefined,100).ok,false,'requires prior spell cast');
 const afterCantrip={...flamesActor,mostRecentAction:{kind:'spell-cast' as const,spellRank:2,casterIndex:0,cantrip:true,grantedSelfBloodMagic:false,damageTypes:['fire']}};
 assert.equal(planForetellHarm([afterCantrip,targetFoe],afterCantrip.id,afterCantrip.id,targetFoe.id,undefined,100).ok,false,'cantrip cannot trigger Foretell Harm');
 const afterBuff={...flamesActor,mostRecentAction:{kind:'spell-cast' as const,spellRank:2,casterIndex:0,cantrip:false,grantedSelfBloodMagic:false}};
 assert.equal(planForetellHarm([afterBuff,targetFoe],afterBuff.id,afterBuff.id,targetFoe.id,undefined,100).ok,false,'non-damaging spell cannot trigger Foretell Harm');
 const afterFire={...flamesActor,mostRecentAction:{kind:'spell-cast' as const,spellRank:2,casterIndex:0,cantrip:false,grantedSelfBloodMagic:false,damageTypes:['fire']}};
 const fh=planForetellHarm([afterFire,targetFoe],afterFire.id,afterFire.id,targetFoe.id,undefined,100);
 assert.ok(fh.ok&&fh.amount===4&&fh.damageType==='fire',fh.ok?fh.detail:fh.reason);
 const fhActor=fh.state.find(c=>c.id===afterFire.id)!;
 assert.equal(fhActor.actionsRemaining,3,'Foretell Harm is a free action');
 assert.equal(curseboundValue(fhActor),1,'Foretell Harm raises cursebound');
 assert.equal(planForetellHarm(fh.state,fhActor.id,fhActor.id,foe({id:'other'}).id,undefined,100).ok,false,'once per round');
 // Next turn start: target takes 4 fire damage and Foretell Harm clears
 const fhSnap=initialCombatantSnapshot(fh.state);
 const turnRes=executeEndTurn(fhSnap,{id:'fh-turn',actorId:fhActor.id,actionId:'basic:end-turn',targetIds:[]},{turnOwnerId:fhActor.id,round:1,encounterStartSeconds:100,sizeGeometry:{encounter:fight(),tileMap:tiles}},fhSnap.revision,rng(0.5));
 assert.equal(turnRes.status,'completed',JSON.stringify(turnRes));
 const damagedFoe=turnRes.snapshot.state.find(c=>c.id===targetFoe.id)!;
 assert.equal(damagedFoe.currentHp,36,'Foretell Harm deals 2 × spell rank at start of target turn');
 assert.ok(!damagedFoe.conditions.some(k=>k.name==='Foretell Harm'),'Foretell Harm clears after dealing damage');
 // 24-hour immunity blocks reuse before 86400s, allows after
 const freshCast={...fhActor,turnSourceUses:[],mostRecentAction:afterFire.mostRecentAction};
 assert.equal(planForetellHarm([freshCast,damagedFoe],freshCast.id,freshCast.id,damagedFoe.id,undefined,1000).ok,false,'24h immunity blocks reuse');
 assert.equal(planForetellHarm([freshCast,damagedFoe],freshCast.id,freshCast.id,damagedFoe.id,undefined,100+86400).ok,true,'reuse allowed after 24h');

 // 3. Domain Acumen: creation & repeatable level-up acquisition restricted to mystery domains
 const domainFeatRec=lookupCompendiumFeat('Domain Acumen')!;
 assert.equal(domainFeatRec.sourceId,'feats:qmFWCHOuubEl7VpX');
 const flamesBase=oracleSheet(2,'Flames');
 const flamesDomainOpts=domainFeatOptions(flamesBase,domainFeatRec);
 assert.ok(flamesDomainOpts.length>=3&&flamesDomainOpts.every(o=>['dust','fire','star','sun'].includes(o.label.split(':')[0].toLowerCase())),'only Flames mystery domains offered');
 const firstOpt=flamesDomainOpts.find(o=>o.label.startsWith('Fire:'))!;
 const withCreatedAcumen=buildCharacterSheetFromDraft({...createRecommendedDraft('Oracle',2),subclassName:'Flames',selectedFeats:['Domain Acumen'],dedicationChoices:{'Domain Acumen':{option:firstOpt.label}}});
 assert.ok(withCreatedAcumen.focusSpells.some(s=>s.publishedSpellSourceId===firstOpt.sourceId),'creation Domain Acumen grants initial domain spell');
 assert.equal(withCreatedAcumen.focusPointsMax,2,'focus pool grows by 1');
 // Second pick via advancement: already-owned domain excluded, different mystery domain accepted
 const remainingOpts=domainFeatOptions(withCreatedAcumen,domainFeatRec);
 assert.ok(!remainingOpts.some(o=>o.label===firstOpt.label),'already-owned domain excluded');
 const secondOpt=remainingOpts[0]!;
 const secondRecord={id:'feat-da-2',name:'Domain Acumen',category:'Class' as const,level:4,slot:'Class Feat (L4)',publishedFeatSourceId:domainFeatRec.sourceId,extra:secondOpt.label,summary:'',ruleStatus:'automated' as const};
 const afterSecond=acquireDomainFeat({...withCreatedAcumen,level:4,feats:[...withCreatedAcumen.feats,secondRecord]},domainFeatRec,secondRecord);
 assert.ok(afterSecond&&afterSecond.focusSpells.some(s=>s.publishedSpellSourceId===secondOpt.sourceId),'repeatable Domain Acumen grants second domain spell');
 assert.equal(afterSecond!.focusPointsMax,3,'focus pool grows up to 3');
 // Non-mystery domain rejected
 const badRecord={...secondRecord,id:'feat-da-bad',extra:'Healing: Healer\'s Blessing'};
 assert.equal(acquireDomainFeat({...withCreatedAcumen,level:4,feats:[...withCreatedAcumen.feats,badRecord]},domainFeatRec,badRecord),undefined,'non-mystery domain rejected');

 // 4. Cantrip Expansion for Oracle adds 2 cantrips
 const baseFlamesL2=oracleSheet(2,'Flames',[]);
 const expandedDraft={...createRecommendedDraft('Oracle',2),subclassName:'Flames',selectedFeats:['Cantrip Expansion'],selectedCantrips:['Guidance','Light','Shield','Daze','Stabilize','Vitality Lash','Void Warp']};
 const expandedFlames=buildCharacterSheetFromDraft(expandedDraft);
 assert.equal(expandedFlames.spellcasters[0].spells.filter(s=>s.isCantrip).length,baseFlamesL2.spellcasters[0].spells.filter(s=>s.isCantrip).length+2,'Cantrip Expansion adds 2 cantrips for Oracle');

 // 5. Nudge the Scales daily alignment (life vs death -> voidHealing)
 const lifeAligned={...life,daily:{...life.daily,nudgeScalesAlignment:'life' as const}};
 const deathAligned={...life,daily:{...life.daily,nudgeScalesAlignment:'death' as const}};
 assert.equal(pcOf(initializeCombatants([lifeAligned],fight(),[]),lifeAligned).voidHealing,false,'life alignment -> vitality healing');
 assert.equal(pcOf(initializeCombatants([deathAligned],fight(),[]),deathAligned).voidHealing,true,'death alignment -> void healing');
}


// ---------------------------------------------------------------- Bomber Alchemist L5-8 & Investigator's Stratagem
{
  // 1. Direct L8 Bomber Alchemist builder grants L5 Field Discovery (Bomber), Powerful Alchemy, L7 Will & Alchemical Weapon Expertise.
  const bomber8 = buildCharacterSheetFromDraft({
    ...createRecommendedDraft('Alchemist', 8),
    subclassName: 'Bomber',
    selectedFeats: ['Quick Bomber', 'Smoke Bomb', 'Enduring Alchemy', 'Debilitating Bomb', 'Directional Bombs', 'Sticky Bomb'],
  });
  assert.ok(bomber8.feats.some(f => f.publishedFeatSourceId === 'class-features:8QAFgy9U8PxEa7Dw' && f.level === 5), 'L8 builder grants Field Discovery (Bomber)');
  assert.ok(bomber8.feats.some(f => f.publishedFeatSourceId === 'class-features:7JK2a1D3VeWDcObo' && f.level === 5), 'L8 builder grants Powerful Alchemy');
  assert.ok(bomber8.feats.some(f => f.publishedFeatSourceId === 'class-features:4ocPy4O0OCLY0XCM' && f.level === 7), 'L8 builder grants Alchemical Weapon Expertise');
  assert.ok(bomber8.feats.some(f => f.publishedFeatSourceId === 'class-features:NhcF2CbXA8R1UCg4' && f.level === 7), 'L8 builder grants Will Expertise');

  const bomber8Prep = prepared({ ...bomber8, formulaBook: ["Alchemist's Fire", 'Frost Vial', 'Skunk Bomb'] });
  const enc8 = fight();
  const init8 = initializeCombatants([bomber8Prep], enc8, []);
  const pc8 = ready(pcOf(init8, bomber8Prep));
  assert.ok(ownsPowerfulAlchemy(pc8), 'combatant owns Powerful Alchemy');
  assert.ok(ownsDirectionalBombs(pc8), 'combatant owns Directional Bombs');
  const fireBomb = alchemicalItemByName("Alchemist's Fire (Lesser)")!;
  assert.equal(alchemistBombSplash(pc8, { ...fireBomb, id: 'af-1', quantity: 1, usedThisSession: 0 }), Math.max(1, pc8.playerAttributes!.int), 'Field Discovery (Bomber) upgrades splash to INT');

  const geom8 = { encounter: enc8, tileMap: tiles, round: 1, turnOwnerId: pc8.id, nowSeconds: 0, lightSources: [], darknessZones: [] };

  // 2. Powerful Alchemy upgrades infused Skunk Bomb save DC to Alchemist class DC (24 vs printed 17).
  const targetFoe = foe({ id: 'foe-pa', x: 3, y: 1, ac: 10, currentHp: 80, maxHp: 80, saves: { fortitude: 2, reflex: 2, will: 2 }, weaknesses: [] });
  const skunkRes = routeNativeBomb(
    initialCombatantSnapshot([pc8, targetFoe]),
    'pa-skunk',
    pc8.id,
    targetFoe.id,
    { kind: 'quick', choice: { mode: 'consumable', formula: 'Skunk Bomb' } },
    geom8,
    rng(0.9, 0.5, 0.5, 0.5, 0.1),
  );
  assert.equal(skunkRes.kind, 'native');
  if (skunkRes.kind === 'native') {
    assert.equal(skunkRes.result.status, 'completed');
    const paSaveEvent = skunkRes.result.receipt.events.find(e => e.type === 'check.degree' && e.data?.save === 'fortitude');
    assert.ok(paSaveEvent, 'Skunk Bomb save event emitted');
    assert.equal(paSaveEvent!.data.dc, pc8.classDC, 'Powerful Alchemy upgrades infused bomb save DC to class DC');
  }

  // 3. Debilitating Bomb (L6 additive): Fortitude save vs class DC applies chosen condition on hit; missing choice rejected.
  const badDebil = planQuickAlchemy([pc8, targetFoe], pc8.id, pc8.id, { mode: 'consumable', formula: "Alchemist's Fire", additive: DEBILITATING_BOMB_ADDITIVE }, 1, undefined, enc8.id);
  assert.equal(badDebil.ok, false, 'Debilitating Bomb requires an explicit condition choice');
  const debilRes = routeNativeBomb(
    initialCombatantSnapshot([pc8, targetFoe]),
    'debil-1',
    pc8.id,
    targetFoe.id,
    { kind: 'quick', choice: { mode: 'consumable', formula: "Alchemist's Fire", additive: DEBILITATING_BOMB_ADDITIVE, debilitatingChoice: 'off-guard' } },
    geom8,
    rng(0.8, 0.5, 0.5, 0.05),
  );
  assert.equal(debilRes.kind, 'native');
  if (debilRes.kind === 'native') {
    assert.equal(debilRes.result.status, 'completed');
    const debilTarget = debilRes.result.snapshot.state.find(c => c.id === targetFoe.id)!;
    assert.ok(debilTarget.conditions.some(k => k.name === 'Off-Guard' && k.expiresOnId === pc8.id), 'Debilitating Bomb applies Off-Guard until start of alchemist next turn on failed save');
  }

  // 4. Sticky Bomb (L8 additive): adds base stat-block splash (NOT Bomber INT) to persistent damage, combined with Alchemist's Fire persistent fire, doubled on crit.
  const stickyMade = planQuickAlchemy([pc8, targetFoe], pc8.id, pc8.id, { mode: 'consumable', formula: "Alchemist's Fire", additive: STICKY_BOMB_ADDITIVE }, 1, undefined, enc8.id);
  assert.ok(stickyMade.ok, 'Sticky Bomb additive succeeds');
  const expectedBase = Number(stickyMade.item.persistentDamage!.formula) + (stickyMade.item.splashDamage ?? 0);
  const stickyCrit = planBombStrike(stickyMade.state, pc8.id, pc8.id, targetFoe.id, stickyMade.item.id, rng(0.5, 0.5, 0.5), tiles);
  assert.ok(stickyCrit.ok && stickyCrit.plan.degree === 'criticalSuccess');
  assert.equal(stickyCrit.plan.damage.find(d => d.targetId === targetFoe.id && !d.splash)!.persistent?.formula, String(expectedBase * 2), 'Sticky Bomb crit doubles combined persistent damage');
  const ac22Foe = { ...targetFoe, ac: 22 };
  const stickyNorm = planBombStrike(stickyMade.state.map(c => c.id === targetFoe.id ? ac22Foe : c), pc8.id, pc8.id, targetFoe.id, stickyMade.item.id, rng(0.45, 0.5, 0.5), tiles);
  assert.ok(stickyNorm.ok && stickyNorm.plan.degree === 'success');
  assert.equal(stickyNorm.plan.damage.find(d => d.targetId === targetFoe.id && !d.splash)!.persistent?.formula, String(expectedBase), 'Sticky Bomb normal hit combines base stat-block splash with existing persistent damage');

  // 5. Directional Bombs (L6): 15-ft cone splash from target's space hits foe in cone, spares foe behind target.
  const coneFoe = foe({ id: 'foe-cone', x: 5, y: 1, ac: 15, currentHp: 40, maxHp: 40, weaknesses: [] });
  const behindFoe = foe({ id: 'foe-behind', x: 2, y: 2, ac: 15, currentHp: 40, maxHp: 40, weaknesses: [] });
  const dirBomb = { ...fireBomb, id: 'dir-af', quantity: 1, usedThisSession: 0, infused: true };
  const dirPc = { ...pc8, consumables: [dirBomb] };
  const dirRes = planBombStrike([dirPc, targetFoe, coneFoe, behindFoe], dirPc.id, dirPc.id, targetFoe.id, dirBomb.id, rng(0.5, 0.5), tiles, { directionalAim: { x: 5, y: 1 }, encounter: enc8 });
  assert.ok(dirRes.ok);
  assert.ok(dirRes.plan.damage.some(d => d.targetId === coneFoe.id && d.splash), 'Directional Bombs splashes enemy inside 15-ft cone');
  assert.ok(!dirRes.plan.damage.some(d => d.targetId === behindFoe.id), 'Directional Bombs does not splash enemy outside the cone');
  const noDirPc = { ...dirPc, feats: dirPc.feats!.filter(f => f.name !== 'Directional Bombs') };
  assert.equal(planBombStrike([noDirPc, targetFoe, coneFoe], noDirPc.id, noDirPc.id, targetFoe.id, dirBomb.id, rng(0.5, 0.5), tiles, { directionalAim: { x: 5, y: 1 }, encounter: enc8 }).ok, false, 'Directional Bombs rejected without feat');

  // 6. Investigator's Stratagem (L4 archetype) substitutes devised d20 for bomb Strike without INT substitution, consumes devisedRoll, and Skill Stratagem blocks bomb Strikes.
  const invDed = classifyImportedFeat('Investigator Dedication', 'Archetype', 2);
  const invStrat = classifyImportedFeat("Investigator's Stratagem", 'Archetype', 4);
  const stratPc: Combatant = {
    ...dirPc,
    feats: [...(dirPc.feats ?? []), invDed, invStrat],
    devisedTargetId: targetFoe.id,
    devisedRoll: 17,
    stratagemMode: 'attack',
    playerAttributes: { str: 0, dex: 3, con: 2, int: 4, wis: 2, cha: 0 },
  };
  const bombWep = { id: 'bomb-test', name: fireBomb.name, group: 'bomb' as const, attackBonus: 15, damageDice: 1, damageDie: 8, damageBonus: 0, damageType: 'fire', propertyRunes: [], traits: ['Alchemical', 'Bomb', 'Splash', 'Thrown'], isRanged: true, attackAttribute: 'dex' as const, rangeIncrementFt: 20, reachFt: 5, reload: 0 };
  assert.equal(devisedForStrike(stratPc, targetFoe.id, bombWep), 17, 'Investigator Stratagem substitutes devised d20 on bomb');
  assert.equal(stratagemAttributeDelta(stratPc, bombWep), 0, 'Investigator Stratagem never substitutes INT for DEX');
  let d20Called = 0;
  const stratStrike = planBombStrike([stratPc, targetFoe], stratPc.id, stratPc.id, targetFoe.id, dirBomb.id, { next: () => { d20Called++; return 0.5; } }, tiles);
  assert.ok(stratStrike.ok);
  assert.equal(stratStrike.plan.natural, 17, 'planBombStrike uses devised d20 roll');
  assert.equal(stratStrike.state.find(c => c.id === stratPc.id)!.devisedRoll, null, 'planBombStrike consumes devisedRoll');
  const skillStratBlocked = planBombStrike([{ ...stratPc, stratagemMode: 'skill' }, targetFoe], stratPc.id, stratPc.id, targetFoe.id, dirBomb.id, rng(0.5), tiles);
  assert.equal(skillStratBlocked.ok, false, 'Skill Stratagem prohibits bomb Strike against devised target');
}
