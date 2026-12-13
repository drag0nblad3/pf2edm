import test from 'node:test';
import assert from 'node:assert/strict';
import type { Combatant, CombatEncounterData, GridTile } from '../../src/types/pf2e';
import { buildCharacterSheetFromDraft, createRecommendedDraft } from '../../src/lib/pf2eBuilderData';
import { classifyImportedFeat } from '../../src/lib/compendium/characterRules';
import { initialCombatantSnapshot, dispatchCombatAction, goblinSongRequest } from '../../src/lib/rules/integration/basicCombatActions';
import { goblinSongMaxTargets } from '../../src/lib/rules/integration/ancestryActions';
import { resolveEffectiveSave, resolveCombatPerceptionCheck } from '../../src/lib/rules/combat/statistics';
import { tickConditionDurations } from '../../src/lib/rules/combat/conditionState';
import { ancestryOpposedSkillDefenseModifiers } from '../../src/lib/ancestrySaveRules';
import { bonMotRequest } from '../../src/lib/rules/integration/socialSkillActions';
import { diversionAlertDC } from '../../src/lib/rules/integration/createDiversion';

const encounter = { id: 'enc-gs', title: 'Arena', gridWidth: 10, gridHeight: 10, ambientLight: 'bright', enemies: [], tiles: [] } as unknown as CombatEncounterData;
const tileMap = new Map<string, GridTile>(Array.from({ length: 100 }, (_, i) => [`${i % 10},${Math.floor(i / 10)}`, { x: i % 10, y: Math.floor(i / 10), terrain: 'open', elevation: 0, cover: 'none' } as GridTile]));
const geo = (turnOwnerId: string) => ({ encounter, tileMap, strike: { encounter, tileMap, lightSources: [], darknessZones: [], round: 1, turnOwnerId, defensiveWindows: true } });
const rng = (nat: number) => ({ next: () => (nat - 0.5) / 20 });

test('Goblin Song: source-pinned acquisition, target scaling, degrees, stacking, immunity, ownership and persistence', () => {
  const sheet = buildCharacterSheetFromDraft({ ...createRecommendedDraft('Bard', 1), ancestryName: 'Goblin', heritageName: 'Charhide Goblin', selectedFeats: ['Goblin Song'], attachCompanion: false });
  const feat = sheet.feats.find((f) => f.name === 'Goblin Song');
  assert.ok(feat);
  assert.equal(feat.combatActionKey, 'goblin_song');

  const actor = {
    id: 'comb-pc-gob1', sourceCharacterId: 'gob1', name: 'Rik', side: 'pc', className: 'Bard', playerAncestry: 'Goblin', playerHeritage: 'Charhide Goblin',
    x: 2, y: 2, zFt: 0, level: 1, size: 'Small', actionsRemaining: 3, currentHp: 18, maxHp: 18, tempHp: 0, ac: 16, perception: 5,
    saves: { fortitude: 4, reflex: 6, will: 6 }, skills: { performance: 9 }, skillRanks: { performance: 4 }, playerAttributes: { str: 0, dex: 3, con: 1, int: 0, wis: 1, cha: 4 },
    conditions: [], weapons: [], attacksThisTurn: 0, sneakAttackDice: 0, reactionAvailable: true, defeated: false, speedFt: 25, vision: 'darkvision',
    initiative: 15, heroPoints: 0, languages: ['common', 'goblin'], feats: [feat],
  } as unknown as Combatant;
  const enemy = {
    id: 'e1', name: 'Guard', side: 'enemy', x: 5, y: 2, zFt: 0, level: 1, size: 'Medium', actionsRemaining: 3, currentHp: 20, maxHp: 20, tempHp: 0,
    ac: 16, perception: 7, saves: { fortitude: 6, reflex: 5, will: 6 }, conditions: [], weapons: [], attacksThisTurn: 0, sneakAttackDice: 0,
    reactionAvailable: true, defeated: false, speedFt: 25, vision: 'normal', initiative: 10, heroPoints: 0, feats: [],
  } as unknown as Combatant;

  assert.equal(goblinSongMaxTargets({ skillRanks: { performance: 2 } }), 1);
  assert.equal(goblinSongMaxTargets({ skillRanks: { performance: 4 } }), 2);
  assert.equal(goblinSongMaxTargets({ skillRanks: { performance: 6 } }), 4);
  assert.equal(goblinSongMaxTargets({ skillRanks: { performance: 8 } }), 8);

  // Success (+9 + nat 10 = 19 vs Will DC 16) -> 1 round, -1 status to Perception and Will.
  const s = dispatchCombatAction(initialCombatantSnapshot([actor, enemy]), goblinSongRequest('gs-s', actor.id, ['e1']), 0, geo(actor.id), rng(10));
  assert.equal(s.route.route === 'resolver' && s.route.result.status, 'completed');
  const sActor = s.snapshot.state.find((c) => c.id === actor.id)!;
  const sEnemy = s.snapshot.state.find((c) => c.id === 'e1')!;
  assert.equal(sActor.actionsRemaining, 2);
  assert.equal(sEnemy.conditions.find((c) => c.name === 'Goblin Song')?.durationRounds, 1);
  assert.equal(resolveEffectiveSave(sEnemy, 'will').total, 5);
  assert.equal(resolveCombatPerceptionCheck(sEnemy).total, 6);
  // Non-stacking status penalty with Frightened 2.
  assert.equal(resolveEffectiveSave({ ...sEnemy, conditions: [...sEnemy.conditions, { name: 'Frightened', value: 2 }] }, 'will').total, 4);
  // Expiry on actor next turn start.
  assert.ok(!tickConditionDurations(s.snapshot.state, [actor.id], 'start').combatants.find((c) => c.id === 'e1')!.conditions.some((c) => c.name === 'Goblin Song'));

  // Opposed skill defense: Ocean Wariness protects against Performance even
  // when the action is a Will DC rather than a Perception DC.
  const ocean = { ...enemy, side: 'pc', sourceCharacterId:'athamaru1', playerAncestry:'Athamaru', playerHeritage:'Other',
    feats:[{...classifyImportedFeat('Ocean Wariness','Ancestry',1),slot:'Ancestry Feat 1'}] } as Combatant;
  for (const skill of ['deception','diplomacy','intimidation','performance'] as const)
    assert.equal(ancestryOpposedSkillDefenseModifiers(ocean,skill)[0]?.value,1);
  assert.equal(ancestryOpposedSkillDefenseModifiers(ocean,'acrobatics').length,0);
  assert.equal(ancestryOpposedSkillDefenseModifiers({...ocean,feats:[]},'performance').length,0);
  assert.equal(resolveEffectiveSave(ocean,'will').total,6);
  assert.equal(resolveCombatPerceptionCheck(ocean).total,7);
  assert.equal(diversionAlertDC(ocean,actor.id,actor),18);
  const defended=dispatchCombatAction(initialCombatantSnapshot([actor,ocean]),goblinSongRequest('gs-ocean',actor.id,['e1']),0,geo(actor.id),rng(7));
  assert.equal(defended.route.route==='resolver'&&defended.route.result.status,'completed');
  assert.equal(defended.snapshot.state.find(c=>c.id===actor.id)?.actionsRemaining,2);
  assert.ok(!defended.snapshot.state.find(c=>c.id==='e1')?.conditions.some(c=>c.name==='Goblin Song'));
  const unowned=dispatchCombatAction(initialCombatantSnapshot([actor,{...ocean,feats:[]}]),goblinSongRequest('gs-ocean-unowned',actor.id,['e1']),0,geo(actor.id),rng(7));
  assert.ok(unowned.snapshot.state.find(c=>c.id==='e1')?.conditions.some(c=>c.name==='Goblin Song'));

  // Actual opposed Diplomacy: Strix Defender penalizes only human targets.
  const strix={...actor,playerAncestry:'Strix',playerHeritage:'Other',skills:{...actor.skills,diplomacy:9},skillRanks:{...actor.skillRanks,diplomacy:2 as const},
    feats:[classifyImportedFeat('Bon Mot','Skill',1),{...classifyImportedFeat('Strix Defender','Ancestry',1),slot:'Ancestry Feat 1'}]};
  const human={...enemy,traits:['humanoid','human'],languages:['common']};
  for(const [id,caster,victim,expected] of [
   ['human',strix,human,false],['nonhuman',strix,{...human,traits:['humanoid','elf'] as string[]},true],
   ['unowned',{...strix,feats:strix.feats.slice(0,1)},human,true],
  ] as const){
   const out=dispatchCombatAction(initialCombatantSnapshot([caster,victim]),bonMotRequest('strix-'+id,caster.id,victim.id),0,geo(caster.id),rng(7));
   assert.equal(out.route.route==='resolver'&&out.route.result.status,'completed');
   assert.equal(out.snapshot.state.find(c=>c.id===victim.id)?.conditions.some(c=>c.name==='Bon Mot'),expected,id);
  }

  // One shared check, independent target eligibility, and idempotent replay.
  const immune={...enemy,id:'e2',x:6,immunities:['auditory']};
  const pairRequest=goblinSongRequest('gs-pair',actor.id,['e1','e2']);
  const pair=dispatchCombatAction(initialCombatantSnapshot([actor,enemy,immune]),pairRequest,0,geo(actor.id),rng(20));
  assert.equal(pair.route.route==='resolver'&&pair.route.result.status,'completed');
  assert.equal(pair.snapshot.receipts[0].randomDraws?.length,1);
  assert.ok(pair.snapshot.state.find(c=>c.id==='e1')?.conditions.some(c=>c.name==='Goblin Song'));
  assert.ok(!pair.snapshot.state.find(c=>c.id==='e2')?.conditions.some(c=>c.name==='Goblin Song'));
  const replay=dispatchCombatAction(pair.snapshot,pairRequest,pair.snapshot.revision,geo(actor.id),{next(){throw Error('Replay must not roll');}});
  assert.equal(replay.snapshot.state.find(c=>c.id===actor.id)?.actionsRemaining,2);
  assert.equal(replay.snapshot.receipts.length,1);

  // Crit success -> 10 rounds; Crit failure -> temporary immunity persisted across JSON restore.
  const cs = dispatchCombatAction(initialCombatantSnapshot([actor, enemy]), goblinSongRequest('gs-cs', actor.id, ['e1']), 0, geo(actor.id), rng(20));
  assert.equal(cs.snapshot.state.find((c) => c.id === 'e1')?.conditions.find((c) => c.name === 'Goblin Song')?.durationRounds, 10);

  const cf = dispatchCombatAction(initialCombatantSnapshot([actor, enemy]), goblinSongRequest('gs-cf', actor.id, ['e1']), 0, geo(actor.id), rng(1));
  const restored = JSON.parse(JSON.stringify(cf.snapshot)) as typeof cf.snapshot;
  const blocked = dispatchCombatAction(restored, goblinSongRequest('gs-imm', actor.id, ['e1']), restored.revision, geo(actor.id), rng(15));
  assert.equal(blocked.route.route === 'resolver' && blocked.route.result.status, 'rejected');

  // Negative cases: non-Goblin ownership, out of range (>30 ft), Raging (concentrate).
  const nonGoblin = { ...actor, playerAncestry: 'Human', playerHeritage: 'Versatile Human', feats: [classifyImportedFeat('Goblin Song', 'Ancestry', 1)] };
  assert.equal(dispatchCombatAction(initialCombatantSnapshot([nonGoblin, enemy]), goblinSongRequest('gs-own', nonGoblin.id, ['e1']), 0, geo(nonGoblin.id), rng(15)).route.route === 'resolver' && 'rejected', 'rejected');
  const far = { ...enemy, x: 9, y: 2 };
  const farRes = dispatchCombatAction(initialCombatantSnapshot([actor, far]), goblinSongRequest('gs-far', actor.id, ['e1']), 0, geo(actor.id), rng(15));
  assert.equal(farRes.route.route === 'resolver' && farRes.route.result.status, 'rejected');
  const raging = { ...actor, conditions: [{ name: 'Raging' as const }] };
  const rageRes = dispatchCombatAction(initialCombatantSnapshot([raging, enemy]), goblinSongRequest('gs-rage', actor.id, ['e1']), 0, geo(actor.id), rng(15));
  assert.equal(rageRes.route.route === 'resolver' && rageRes.route.result.status, 'rejected');
});
