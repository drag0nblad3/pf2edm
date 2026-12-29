import type { AdventurePathEncounterSpec } from '../../../lib/campaigns/apFramework/types';
import type { GridTile } from '../../../types/pf2e';

export interface ChainsMapSpec {
  readonly id: string;
  readonly label: string;
  readonly url: string;
  readonly gridWidth: number;
  readonly gridHeight: number;
  readonly act: 1 | 2 | 5 | 7;
  readonly summary: string;
}

/**
 * Bundled top-down gridless WEBP battlemaps for Chains of the Ashen Crown.
 * Every file lives under /public/assets/aistudio/.
 */
export const CHAINS_MAPS = {
  operaRafters: {
    id: 'chains-map-opera-rafters',
    label: 'Sunken Proscenium Backstage Rafters',
    url: '/assets/aistudio/chains-map-opera-rafters_25c4ec73.webp',
    gridWidth: 16,
    gridHeight: 12,
    act: 1,
    summary: 'Backstage catwalks, velvet stage curtains, and stacked wooden prop crates inside the flooded Westcrown opera-crypt.',
  },
  customsBarge: {
    id: 'chains-map-customs-barge',
    label: 'Westcrown Customs Pier Four Barge',
    url: '/assets/aistudio/chains-map-customs-barge_4785a7fb.webp',
    gridWidth: 20,
    gridHeight: 14,
    act: 1,
    summary: 'Fog-wrapped canal customs barge moored beside a cobblestone quay, tax crates, and brass curfew alarm bell.',
  },
  velvetAlley: {
    id: 'chains-map-velvet-alley',
    label: 'Velvet Alley Shadow Letter-Drop',
    url: '/assets/aistudio/chains-map-velvet-alley_800732ff.webp',
    gridWidth: 18,
    gridHeight: 14,
    act: 1,
    summary: 'Rain-slicked Westcrown back-alley flanked by iron fire-escapes, shadowed balconies, and damp brick archways.',
  },
  canalSteps: {
    id: 'chains-map-canal-steps',
    label: 'Curfew Canal Steps Intersection',
    url: '/assets/aistudio/chains-map-canal-steps_f4f95f23.webp',
    gridWidth: 20,
    gridHeight: 16,
    act: 1,
    summary: 'Stepped Westcrown canal intersection lit by flickering gas-lamps during a Dottari kennel sweep.',
  },
  probateVault: {
    id: 'chains-map-probate-vault',
    label: 'Westcrown Probate Archive Vault',
    url: '/assets/aistudio/chains-map-probate-vault_8e9ee7f5.webp',
    gridWidth: 18,
    gridHeight: 18,
    act: 1,
    summary: 'Domed iron probate archive stacked with red-wax ledger shelves, a brass notary dais, and smoking braziers.',
  },
  masqueradeBallroom: {
    id: 'chains-map-masquerade-ballroom',
    label: 'Masquerade of the Crimson Lease Ballroom (Act II Flagship)',
    url: '/assets/aistudio/chains-map-masquerade-ballroom_325f0fd5.webp',
    gridWidth: 24,
    gridHeight: 16,
    act: 2,
    summary: 'Marble Thrune noble gala hall beneath crystal chandeliers, crimson curtains, and mezzanine spy balconies.',
  },
  inquisitorSanctum: {
    id: 'chains-map-inquisitor-sanctum',
    label: 'Egorian Inquisitor Sanctum (Act V Flagship)',
    url: '/assets/aistudio/chains-map-inquisitor-sanctum_a4b0f520.webp',
    gridWidth: 22,
    gridHeight: 18,
    act: 5,
    summary: 'Scarlet-draped Egorian court sanctum anchoring the planar transit seal to Avernus.',
  },
  chancelleryDis: {
    id: 'chains-map-chancellery-dis',
    label: 'Contract Chancellery of Dis (Act VII Finale)',
    url: '/assets/aistudio/chains-map-chancellery-dis_c26497a3.webp',
    gridWidth: 24,
    gridHeight: 20,
    act: 7,
    summary: 'Blazing bronze-and-iron Chancellery podium in the Iron City of Dis housing the master Ashen Crown Charter.',
  },
} as const satisfies Record<string, ChainsMapSpec>;

export const ALL_CHAINS_MAPS: readonly ChainsMapSpec[] = Object.values(CHAINS_MAPS);

function tileRect(
  x0: number,
  y0: number,
  w: number,
  h: number,
  props: Omit<GridTile, 'x' | 'y'>,
): GridTile[] {
  const out: GridTile[] = [];
  for (let x = x0; x < x0 + w; x += 1) {
    for (let y = y0; y < y0 + h; y += 1) {
      out.push({ x, y, ...props });
    }
  }
  return out;
}

/**
 * All 5 playable Session 0 and Act I encounters for Chains of the Ashen Crown.
 * Every creature binds strictly to a pinned ORC Foundry compendiumId.
 */
export const CHAINS_ACT1_ENCOUNTER_MAP = {
  listeningDrone: {
    id: 'chains-enc-s0-listening-drone',
    title: 'Static in the Rafters',
    subtitle: 'Session 0 · Practice Skirmish · Trivial Threat (Level 1)',
    description:
      'A burnished brass Thrune Brass-Eye Listening Drone clicks awake above the Sunken Proscenium catwalks. Smash it before its wax-cylinder chime alerts the street Dottari and spikes Safehouse Heat.',
    intendedPartyLevel: 1,
    expectedSeverity: 'Trivial',
    gridWidth: CHAINS_MAPS.operaRafters.gridWidth,
    gridHeight: CHAINS_MAPS.operaRafters.gridHeight,
    backgroundMapUrl: CHAINS_MAPS.operaRafters.url,
    ambientLight: 'dim',
    lightSources: [
      { id: 'ls-chains-s0-footlight', x: 8, y: 8, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Hooded stage lantern' },
    ],
    terrainTiles: [
      ...tileRect(4, 5, 2, 1, { terrain: 'cover', floorMaterial: 'wood', objectKind: 'crate', label: 'Opera prop crates' }),
      ...tileRect(10, 5, 2, 1, { terrain: 'cover', floorMaterial: 'wood', objectKind: 'crate', label: 'Velvet backdrop rack' }),
    ],
    pcSpawns: [
      { x: 6, y: 9 },
      { x: 7, y: 9 },
      { x: 8, y: 9 },
      { x: 9, y: 9 },
    ],
    creatures: [
      {
        id: 'chains-s0-drone-1',
        compendiumId: 'pathfinder-monster-core-2:9Uc7T3x3cxNo7lvY',
        name: 'Thrune Brass-Eye Listening Drone',
        spawnX: 8,
        spawnY: 3,
        tokenColor: '#d97706',
      },
    ],
    lootDrops: [
      {
        id: 'loot-chains-s0-brass-eye',
        name: 'Silenced Thrune Brass-Eye Lens',
        gpValue: 5,
        description: 'Salvaged clockwork optic lens that Daria Ironquill trades for silvered bolts.',
      },
    ],
  },

  customsBarge: {
    id: 'chains-enc-s1-customs-barge',
    title: 'Fog Over Customs Pier Four',
    subtitle: 'Act I, Session 1 · Moderate Threat (Level 2)',
    description:
      'Dottari Night-Watch Troopers and a skittering Wax-Drip Ledger Imp-Husk guard three shackled debt-prisoners and a locked red-wax tax ledger aboard a fog-wrapped customs barge.',
    intendedPartyLevel: 2,
    expectedSeverity: 'Moderate',
    gridWidth: CHAINS_MAPS.customsBarge.gridWidth,
    gridHeight: CHAINS_MAPS.customsBarge.gridHeight,
    backgroundMapUrl: CHAINS_MAPS.customsBarge.url,
    ambientLight: 'dim',
    lightSources: [
      { id: 'ls-chains-s1-pier-lamp', x: 10, y: 4, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Customs pier gas-lamp' },
    ],
    terrainTiles: [
      ...tileRect(0, 7, 20, 3, { terrain: 'difficult', floorMaterial: 'other', label: 'Dark Westcrown canal water' }),
      ...tileRect(8, 6, 4, 5, { terrain: 'open', floorMaterial: 'wood', label: 'Customs gangplank' }),
      ...tileRect(5, 4, 2, 2, { terrain: 'cover', floorMaterial: 'wood', objectKind: 'crate', label: 'Red-wax tax crates' }),
      ...tileRect(13, 4, 2, 2, { terrain: 'cover', floorMaterial: 'wood', objectKind: 'crate', label: 'Tarpaulin cargo stack' }),
    ],
    pcSpawns: [
      { x: 8, y: 12 },
      { x: 9, y: 12 },
      { x: 10, y: 12 },
      { x: 11, y: 12 },
    ],
    creatures: [
      {
        id: 'chains-s1-guard-1',
        compendiumId: 'pathfinder-npc-core:Aktz95gNNzfAiTzk',
        name: 'Dottari Night-Watch Trooper',
        spawnX: 8,
        spawnY: 5,
        tokenColor: '#991b1b',
      },
      {
        id: 'chains-s1-guard-2',
        compendiumId: 'pathfinder-npc-core:Aktz95gNNzfAiTzk',
        name: 'Dottari Night-Watch Trooper',
        spawnX: 12,
        spawnY: 5,
        tokenColor: '#991b1b',
      },
      {
        id: 'chains-s1-ort-1',
        compendiumId: 'pathfinder-monster-core:kohQQtOfhwxbzWZB',
        name: 'Wax-Drip Ledger Imp-Husk',
        spawnX: 10,
        spawnY: 3,
        tokenColor: '#dc2626',
      },
    ],
    lootDrops: [
      {
        id: 'loot-chains-s1-ledger',
        name: 'Westcrown Red-Wax Tax Ledger',
        gpValue: 30,
        description: 'Locked Chelish customs manifest carrying a three-step cipher stamped by Magistrate Vex.',
      },
    ],
  },

  shadowLetterDrop: {
    id: 'chains-enc-s2-shadow-letter-drop',
    title: 'Exchange in Velvet Alley',
    subtitle: 'Act I, Session 2 · Moderate Threat (Level 2)',
    description:
      'In a rain-slicked Westcrown back-alley, a Nidal Velvet-Blade Spotter passes a blackmail dossier to an Inquisitor’s Contract-Quill Imp. Intercept the packet before the Imp flies off with Loophole I!',
    intendedPartyLevel: 2,
    expectedSeverity: 'Moderate',
    gridWidth: CHAINS_MAPS.velvetAlley.gridWidth,
    gridHeight: CHAINS_MAPS.velvetAlley.gridHeight,
    backgroundMapUrl: CHAINS_MAPS.velvetAlley.url,
    ambientLight: 'dim',
    terrainTiles: [
      ...tileRect(3, 4, 2, 2, { terrain: 'cover', floorMaterial: 'stone', label: 'Iron fire-escape landing' }),
      ...tileRect(13, 4, 2, 2, { terrain: 'cover', floorMaterial: 'stone', label: 'Rain-slicked brick buttress' }),
      ...tileRect(7, 7, 4, 2, { terrain: 'difficult', floorMaterial: 'stone', label: 'Flooded alley cobblestones' }),
    ],
    pcSpawns: [
      { x: 7, y: 11 },
      { x: 8, y: 11 },
      { x: 9, y: 11 },
      { x: 10, y: 11 },
    ],
    creatures: [
      {
        id: 'chains-s2-imp-1',
        compendiumId: 'pathfinder-monster-core:yPYQC2bfOYmqcfIB',
        name: 'Inquisitor’s Contract-Quill Imp',
        spawnX: 9,
        spawnY: 4,
        tokenColor: '#dc2626',
      },
      {
        id: 'chains-s2-fetchling-1',
        compendiumId: 'pathfinder-monster-core-2:WQdWybW4owJWdEnQ',
        name: 'Nidal Velvet-Blade Spotter',
        spawnX: 5,
        spawnY: 5,
        tokenColor: '#4338ca',
      },
      {
        id: 'chains-s2-ort-1',
        compendiumId: 'pathfinder-monster-core:kohQQtOfhwxbzWZB',
        name: 'Wax-Drip Ledger Imp-Husk',
        spawnX: 12,
        spawnY: 6,
        tokenColor: '#b91c1c',
      },
    ],
    lootDrops: [
      {
        id: 'loot-chains-s2-blackmail',
        name: 'Vex’s Forged Probate Witness Packet (Loophole I)',
        gpValue: 40,
        description: 'Blackmail receipts proving Cassian Vex forged witness seals on Westcrown debt contracts.',
      },
    ],
  },

  kennelSweep: {
    id: 'chains-enc-s3-kennel-sweep',
    title: 'Hounds on the Canal Steps',
    subtitle: 'Act I, Session 3 · Moderate Threat (Level 3)',
    description:
      'A Dottari Precinct Sergeant unleashes a glowing Cinder-Chain Kennel Hound down the stepped canal intersection hunting the Sunken Proscenium’s scent. Watch out for fire breath and fire immunity!',
    intendedPartyLevel: 3,
    expectedSeverity: 'Moderate',
    gridWidth: CHAINS_MAPS.canalSteps.gridWidth,
    gridHeight: CHAINS_MAPS.canalSteps.gridHeight,
    backgroundMapUrl: CHAINS_MAPS.canalSteps.url,
    ambientLight: 'dim',
    lightSources: [
      { id: 'ls-chains-s3-gaslamp-w', x: 6, y: 7, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Curfew gas-lamp' },
      { id: 'ls-chains-s3-gaslamp-e', x: 14, y: 7, brightRadiusFt: 20, dimRadiusFt: 40, label: 'Curfew gas-lamp' },
    ],
    terrainTiles: [
      ...tileRect(4, 6, 12, 2, { terrain: 'difficult', floorMaterial: 'stone', label: 'Stepped canal stairs' }),
      ...tileRect(5, 9, 1, 1, { terrain: 'cover', floorMaterial: 'stone', label: 'Stone archway pillar' }),
      ...tileRect(14, 9, 1, 1, { terrain: 'cover', floorMaterial: 'stone', label: 'Stone archway pillar' }),
    ],
    pcSpawns: [
      { x: 8, y: 13 },
      { x: 9, y: 13 },
      { x: 10, y: 13 },
      { x: 11, y: 13 },
    ],
    creatures: [
      {
        id: 'chains-s3-hellhound-1',
        compendiumId: 'pathfinder-monster-core:RTviEfjYnsXa0wkT',
        name: 'Cinder-Chain Kennel Hound',
        spawnX: 10,
        spawnY: 5,
        tokenColor: '#ea580c',
      },
      {
        id: 'chains-s3-officer-1',
        compendiumId: 'pathfinder-npc-core:thDJ5N0wUvI1JOa6',
        name: 'Dottari Precinct Sergeant',
        spawnX: 7,
        spawnY: 4,
        tokenColor: '#7f1d1d',
      },
      {
        id: 'chains-s3-guard-1',
        compendiumId: 'pathfinder-npc-core:Aktz95gNNzfAiTzk',
        name: 'Dottari Night-Watch Trooper',
        spawnX: 13,
        spawnY: 4,
        tokenColor: '#991b1b',
      },
    ],
    lootDrops: [
      {
        id: 'loot-chains-s3-kennel-warrant',
        name: 'Silvered Officer’s Sabre & Curfew Cipher Key',
        gpValue: 65,
        description: 'Silvered sidearm plus patrol schedules pointing to Cassian Vex’s midnight probate vault.',
      },
    ],
  },

  probateVaultClimax: {
    id: 'chains-enc-s4-probate-vault-climax',
    title: 'Cross-Examination in the Probate Vault',
    subtitle: 'Act I Finale, Session 4 · Severe Threat (Level 4)',
    description:
      'Magistrate Cassian Vex presides over a midnight foreclosure inside Westcrown’s domed probate vault, flanked by a Zebub eavesdropper devil, a Cinder-Chain Kennel Hound, and a red-sashed Enforcer. Invoking Loophole I strips Vex’s buff and makes his Enforcer desert!',
    intendedPartyLevel: 4,
    expectedSeverity: 'Severe',
    gridWidth: CHAINS_MAPS.probateVault.gridWidth,
    gridHeight: CHAINS_MAPS.probateVault.gridHeight,
    backgroundMapUrl: CHAINS_MAPS.probateVault.url,
    ambientLight: 'bright',
    lightSources: [
      { id: 'ls-chains-s4-brazier-w', x: 5, y: 5, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Red-wax brazier' },
      { id: 'ls-chains-s4-brazier-e', x: 12, y: 5, brightRadiusFt: 25, dimRadiusFt: 50, label: 'Red-wax brazier' },
    ],
    terrainTiles: [
      ...tileRect(7, 4, 4, 2, { terrain: 'open', floorMaterial: 'stone', label: 'Brass notary dais' }),
      ...tileRect(3, 8, 2, 3, { terrain: 'cover', floorMaterial: 'stone', label: 'Tall iron ledger stacks' }),
      ...tileRect(13, 8, 2, 3, { terrain: 'cover', floorMaterial: 'stone', label: 'Tall iron ledger stacks' }),
    ],
    pcSpawns: [
      { x: 7, y: 15 },
      { x: 8, y: 15 },
      { x: 9, y: 15 },
      { x: 10, y: 15 },
    ],
    creatures: [
      {
        id: 'chains-s4-vex-1',
        compendiumId: 'pathfinder-monster-core-2:R2Vgjb3Mpyq6HyjM',
        name: 'Magistrate Cassian Vex, Hellbound Barrister',
        spawnX: 9,
        spawnY: 4,
        tokenColor: '#991b1b',
      },
      {
        id: 'chains-s4-zebub-1',
        compendiumId: 'pathfinder-monster-core-2:IE0EM4KDUbI5ZJz0',
        name: 'Gala-Eavesdropper Accuser Devil',
        spawnX: 12,
        spawnY: 5,
        tokenColor: '#7c2d12',
      },
      {
        id: 'chains-s4-hellhound-1',
        compendiumId: 'pathfinder-monster-core:RTviEfjYnsXa0wkT',
        name: 'Cinder-Chain Kennel Hound',
        spawnX: 6,
        spawnY: 6,
        tokenColor: '#ea580c',
      },
      {
        id: 'chains-s4-ruffian-1',
        compendiumId: 'pathfinder-npc-core:MNb1Hjd2gKimnfvV',
        name: 'Thrune Street-Informant Enforcer',
        spawnX: 11,
        spawnY: 8,
        tokenColor: '#475569',
      },
    ],
    lootDrops: [
      {
        id: 'loot-chains-s4-ashen-copy',
        name: 'Transcript of the Ashen Crown Provincial Charter',
        gpValue: 120,
        description: 'Red-wax charter excerpt proving Westcrown’s ley-lines are pledged to the Contract Chancellery of Dis.',
      },
    ],
  },
} as const satisfies Record<string, AdventurePathEncounterSpec>;

export const CHAINS_ACT1_ENCOUNTERS: readonly AdventurePathEncounterSpec[] =
  Object.values(CHAINS_ACT1_ENCOUNTER_MAP);
