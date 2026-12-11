import assert from 'node:assert/strict';
import test from 'node:test';
import {
  inferPcSpriteSelection,
  matchPcSpriteAncestry,
  matchPcSpriteArchetype,
} from '../src/lib/pcSpriteMatcher';
import {
  SKIN_PALETTES,
  applySkinPaletteToPixels,
  computeGreenSkinWeight,
  computeSkinToneWeight,
} from '../src/lib/pcSpritePaletteSwap';

test('pcSpriteMatcher maps all major fighting styles and all four spell schools', () => {
  assert.equal(
    matchPcSpriteArchetype({
      className: 'Champion',
      equipment: ['Full Plate'],
      hasShield: true,
      weapons: [{ name: 'Longsword' }],
    }),
    'heavy_shield'
  );
  assert.equal(
    matchPcSpriteArchetype({
      className: 'Fighter',
      equipment: ['Full Plate'],
      weapons: [{ name: 'Greatsword', hands: 2 }],
    }),
    'heavy_two_hand'
  );
  assert.equal(
    matchPcSpriteArchetype({
      className: 'Fighter',
      equipment: ['Breastplate'],
      hasShield: true,
      weapons: [{ name: 'Battle Axe' }],
    }),
    'medium_shield'
  );
  assert.equal(
    matchPcSpriteArchetype({
      className: 'Barbarian',
      equipment: ['Hide Armor'],
      weapons: [{ name: 'Greataxe', hands: 2 }],
    }),
    'medium_two_hand'
  );
  assert.equal(
    matchPcSpriteArchetype({
      className: 'Monk',
      weapons: [{ name: 'Fist', traits: ['agile', 'finesse', 'unarmed'] }],
    }),
    'unarmored_monk'
  );
  assert.equal(
    matchPcSpriteArchetype({
      className: 'Ranger',
      equipment: ['Studded Leather'],
      weapons: [{ name: 'Longbow', rangeFt: 100 }],
    }),
    'light_bow'
  );
  assert.equal(
    matchPcSpriteArchetype({
      className: 'Rogue',
      equipment: ['Leather Armor'],
      weapons: [
        { name: 'Shortsword', traits: ['agile', 'finesse'] },
        { name: 'Dagger', traits: ['agile', 'finesse'] },
      ],
    }),
    'light_dual_wield'
  );
  assert.equal(
    matchPcSpriteArchetype({
      className: 'Swashbuckler',
      equipment: ['Leather Armor'],
      weapons: [{ name: 'Rapier', traits: ['finesse'] }],
    }),
    'light_duelist'
  );
  assert.equal(matchPcSpriteArchetype({ className: 'Alchemist' }), 'alchemist_bomber');
  assert.equal(matchPcSpriteArchetype({ className: 'Gunslinger' }), 'gunslinger_crossbow');
  assert.equal(matchPcSpriteArchetype({ className: 'Magus' }), 'spellblade_gish');
  assert.equal(matchPcSpriteArchetype({ className: 'Bard' }), 'bard_minstrel');
  assert.equal(matchPcSpriteArchetype({ className: 'Wizard', spellTradition: 'arcane' }), 'caster_arcane');
  assert.equal(matchPcSpriteArchetype({ className: 'Cleric', spellTradition: 'divine' }), 'caster_divine');
  assert.equal(matchPcSpriteArchetype({ className: 'Druid', spellTradition: 'primal' }), 'caster_primal');
  assert.equal(matchPcSpriteArchetype({ className: 'Witch', spellTradition: 'occult' }), 'caster_occult');
  assert.equal(matchPcSpriteArchetype({ className: 'Sorcerer', spellTradition: 'primal' }), 'caster_primal');
});

test('pcSpriteMatcher resolves all 54/54 playable ancestries including Fleshwarp and Goloma', () => {
  assert.equal(matchPcSpriteAncestry('Human'), 'human');
  assert.equal(matchPcSpriteAncestry('Human', 'Aiuvarin (Half-Elf)'), 'elf');
  assert.equal(matchPcSpriteAncestry('Human', 'Dromaar (Half-Orc)'), 'orc');
  assert.equal(matchPcSpriteAncestry('Elf'), 'elf');
  assert.equal(matchPcSpriteAncestry('Dwarf'), 'dwarf');
  assert.equal(matchPcSpriteAncestry('Gnome'), 'gnome');
  assert.equal(matchPcSpriteAncestry('Halfling'), 'halfling');
  assert.equal(matchPcSpriteAncestry('Goblin'), 'goblin');
  assert.equal(matchPcSpriteAncestry('Hobgoblin'), 'hobgoblin');
  assert.equal(matchPcSpriteAncestry('Orc'), 'orc');
  assert.equal(matchPcSpriteAncestry('Leshy'), 'leshy');
  assert.equal(matchPcSpriteAncestry('Catfolk'), 'catfolk');
  assert.equal(matchPcSpriteAncestry('Amurrun'), 'catfolk');
  assert.equal(matchPcSpriteAncestry('Kobold'), 'kobold');
  assert.equal(matchPcSpriteAncestry('Lizardfolk'), 'lizardfolk');
  assert.equal(matchPcSpriteAncestry('Iruxi'), 'lizardfolk');
  assert.equal(matchPcSpriteAncestry('Tengu'), 'tengu');
  assert.equal(matchPcSpriteAncestry('Kitsune'), 'kitsune');
  assert.equal(matchPcSpriteAncestry('Ratfolk'), 'ratfolk');
  assert.equal(matchPcSpriteAncestry('Ysoki'), 'ratfolk');
  assert.equal(matchPcSpriteAncestry('Kholo'), 'kholo');
  assert.equal(matchPcSpriteAncestry('Gnoll'), 'kholo');
  assert.equal(matchPcSpriteAncestry('Tripkee'), 'tripkee');
  assert.equal(matchPcSpriteAncestry('Grippli'), 'tripkee');
  assert.equal(matchPcSpriteAncestry('Fetchling'), 'fetchling');
  assert.equal(matchPcSpriteAncestry('Kayal'), 'fetchling');
  assert.equal(matchPcSpriteAncestry('Automaton'), 'automaton');
  assert.equal(matchPcSpriteAncestry('Sprite'), 'sprite');
  assert.equal(matchPcSpriteAncestry('Skeleton'), 'skeleton');
  assert.equal(matchPcSpriteAncestry('Minotaur'), 'minotaur');
  assert.equal(matchPcSpriteAncestry('Azarketi'), 'azarketi');
  assert.equal(matchPcSpriteAncestry('Gillman'), 'azarketi');
  assert.equal(matchPcSpriteAncestry('Kashrishi'), 'kashrishi');
  assert.equal(matchPcSpriteAncestry('Centaur'), 'centaur');
  assert.equal(matchPcSpriteAncestry('Poppet'), 'poppet');
  assert.equal(matchPcSpriteAncestry('Nagaji'), 'nagaji');
  assert.equal(matchPcSpriteAncestry('Jotunborn'), 'jotunborn');
  assert.equal(matchPcSpriteAncestry('Tanuki'), 'tanuki');
  assert.equal(matchPcSpriteAncestry('Bugbear'), 'bugbear');
  assert.equal(matchPcSpriteAncestry('Faun'), 'faun');
  assert.equal(matchPcSpriteAncestry('Vanara'), 'vanara');
  assert.equal(matchPcSpriteAncestry('Android'), 'android');
  assert.equal(matchPcSpriteAncestry('Samsaran'), 'samsaran');
  assert.equal(matchPcSpriteAncestry('Wayang'), 'wayang');
  assert.equal(matchPcSpriteAncestry('Athamaru'), 'athamaru');
  assert.equal(matchPcSpriteAncestry('Nymph'), 'nymph');
  assert.equal(matchPcSpriteAncestry('Merfolk'), 'merfolk');
  assert.equal(matchPcSpriteAncestry('Strix'), 'strix');
  assert.equal(matchPcSpriteAncestry('Vishkanya'), 'vishkanya');
  assert.equal(matchPcSpriteAncestry('Shoony'), 'shoony');
  assert.equal(matchPcSpriteAncestry('Anadi'), 'anadi');
  assert.equal(matchPcSpriteAncestry('Ghoran'), 'ghoran');
  assert.equal(matchPcSpriteAncestry('Shisk'), 'shisk');
  assert.equal(matchPcSpriteAncestry('Dragonet'), 'dragonet');
  assert.equal(matchPcSpriteAncestry('Sarangay'), 'sarangay');
  assert.equal(matchPcSpriteAncestry('Surki'), 'surki');
  assert.equal(matchPcSpriteAncestry('Yaksha'), 'yaksha');
  assert.equal(matchPcSpriteAncestry('Yaoguai'), 'yaoguai');
  assert.equal(matchPcSpriteAncestry('Gremlin'), 'gremlin');
  assert.equal(matchPcSpriteAncestry('Awakened Animal'), 'awakened_animal');
  assert.equal(matchPcSpriteAncestry('Conrasu'), 'conrasu');
  assert.equal(matchPcSpriteAncestry('Fleshwarp'), 'fleshwarp');
  assert.equal(matchPcSpriteAncestry('Goloma'), 'goloma');
  assert.equal(matchPcSpriteAncestry('Unknown Ancestry'), undefined);

  const inferredGoblin = inferPcSpriteSelection({
    ancestry: 'Goblin',
    className: 'Alchemist',
    gender: 'male',
    skinTone: 'charhide_ash',
  });
  assert.deepEqual(inferredGoblin, {
    ancestry: 'goblin',
    gender: 'male',
    archetype: 'alchemist_bomber',
    skinTone: 'charhide_ash',
  });

  const inferredFungusLeshy = inferPcSpriteSelection({
    ancestry: 'Leshy',
    heritage: 'Fungus Leshy',
    className: 'Druid',
    spellTradition: 'primal',
  });
  assert.deepEqual(inferredFungusLeshy, {
    ancestry: 'leshy',
    gender: 'female',
    archetype: 'caster_primal',
    skinTone: 'default',
  });

  const inferredLeafLeshy = inferPcSpriteSelection({
    ancestry: 'Leshy',
    heritage: 'Leaf Leshy',
    className: 'Ranger',
    weapons: [{ name: 'Shortbow', rangeFt: 60 }],
  });
  assert.deepEqual(inferredLeafLeshy, {
    ancestry: 'leshy',
    gender: 'male',
    archetype: 'light_bow',
    skinTone: 'default',
  });

  const inferredMageAutomaton = inferPcSpriteSelection({
    ancestry: 'Automaton',
    heritage: 'Mage Automaton',
    className: 'Wizard',
    spellTradition: 'arcane',
  });
  assert.deepEqual(inferredMageAutomaton, {
    ancestry: 'automaton',
    gender: 'female',
    archetype: 'caster_arcane',
    skinTone: 'default',
  });

  const inferredWindupPoppet = inferPcSpriteSelection({
    ancestry: 'Poppet',
    heritage: 'Windup Poppet',
    className: 'Bard',
  });
  assert.deepEqual(inferredWindupPoppet, {
    ancestry: 'poppet',
    gender: 'female',
    archetype: 'bard_minstrel',
    skinTone: 'default',
  });
});

test('green-skin palette swap recolors olive goblin skin while sparing ink, steel, and robes', () => {
  const greenWeight = computeGreenSkinWeight(128, 146, 78);
  assert.ok(greenWeight > 0.75, `expected high green skin weight, got ${greenWeight}`);
  assert.equal(computeGreenSkinWeight(20, 18, 18), 0);
  assert.equal(computeGreenSkinWeight(168, 174, 182), 0);
  assert.equal(computeGreenSkinWeight(198, 62, 42), 0);

  const pixels = new Uint8ClampedArray([
    128, 146, 78, 255,
    198, 62, 42, 255,
  ]);
  applySkinPaletteToPixels(pixels, 2, 1, 'charhide_ash', { baseSkinFamily: 'green_skin' });
  assert.ok(Math.abs(pixels[0] - pixels[1]) < 20, `expected ash-neutralized goblin skin, got ${pixels.slice(0, 3)}`);
  assert.deepEqual([...pixels.slice(4, 8)], [198, 62, 42, 255]);
});

test('skin-tone palette swap recolors warm skin pixels while sparing ink, steel, robes, leather, and transparency', () => {
  assert.ok(SKIN_PALETTES.length >= 8);
  // Warm painted peach skin pixel should register high weight
  const skinWeight = computeSkinToneWeight(224, 178, 146);
  assert.ok(skinWeight > 0.75, `expected high skin weight, got ${skinWeight}`);

  // Non-skin materials should register zero weight
  assert.equal(computeSkinToneWeight(20, 18, 18), 0, 'black ink outline untouched');
  assert.equal(computeSkinToneWeight(168, 174, 182), 0, 'steel armor untouched');
  assert.equal(computeSkinToneWeight(52, 86, 176), 0, 'arcane blue robe untouched');
  assert.equal(computeSkinToneWeight(74, 48, 30), 0, 'dark brown leather untouched');

  // 5x1 pixel strip: [skin, ink, steel, blue robe, transparent]
  const pixels = new Uint8ClampedArray([
    224, 178, 146, 255,
    20, 18, 18, 255,
    168, 174, 182, 255,
    52, 86, 176, 255,
    224, 178, 146, 0,
  ]);
  applySkinPaletteToPixels(pixels, 5, 1, 'deep_umber');

  // Skin pixel darkened smoothly toward deep_umber
  assert.ok(pixels[0] < 135 && pixels[1] < 95 && pixels[2] < 70, `expected deep umber skin, got ${pixels.slice(0, 3)}`);
  assert.equal(pixels[3], 255);
  // Ink, steel, blue robe, and transparent pixel preserved identically
  assert.deepEqual([...pixels.slice(4, 8)], [20, 18, 18, 255]);
  assert.deepEqual([...pixels.slice(8, 12)], [168, 174, 182, 255]);
  assert.deepEqual([...pixels.slice(12, 16)], [52, 86, 176, 255]);
  assert.deepEqual([...pixels.slice(16, 20)], [224, 178, 146, 0]);
});
