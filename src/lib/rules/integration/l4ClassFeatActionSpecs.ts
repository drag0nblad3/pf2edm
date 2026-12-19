export const L4_CLASS_FEAT_EFFECT = 'class.l4-feat-action';

export interface L4ActionSpec {
  readonly id: string;
  readonly name: string;
  readonly target: 'self' | 'creature';
  readonly traits: readonly string[];
}

/**
 * Leaf-only manifest of L1-L4 class feat actions registered through ActionResolver.
 * Keep exact published IDs and zero imports so context/registry modules never form ESM cycles.
 */
export const L4_CLASS_FEAT_ACTION_SPECS: readonly L4ActionSpec[] = [
  // Guardian
  { id: 'feats:sMKUJQ29CYYoB7b0', name: 'Covering Stance', target: 'self', traits: ['guardian', 'stance'] },
  { id: 'feats:UKXaMhb9qlPYw1HD', name: 'Hampering Stance', target: 'self', traits: ['guardian', 'stance'] },
  { id: 'feats:qD5At83TIxznCwPg', name: 'Shielding Taunt', target: 'creature', traits: ['auditory', 'concentrate', 'guardian'] },
  { id: 'feats:eje2BkIpxCrf39E9', name: 'Armored Courage', target: 'self', traits: ['concentrate', 'guardian'] },
  // Magus
  { id: 'feats:X9AkydrMdFwg7qIn', name: 'Spell Parry', target: 'self', traits: ['magus'] },
  { id: 'feats:Q47qXtK2cevjYUXe', name: 'Running Recharge', target: 'self', traits: ['magus'] },
  { id: 'feats:0yPbPVEESwB6Bdfw', name: "Magus's Analysis", target: 'creature', traits: ['concentrate', 'magus'] },
  // Thaumaturge
  { id: 'feats:fUR72e3t7p2IcqqG', name: 'Divine Disharmony', target: 'creature', traits: ['esoterica', 'manipulate', 'thaumaturge'] },
  { id: 'feats:oQVp2UhXVBcELma5', name: 'Root to Life', target: 'creature', traits: ['manipulate', 'thaumaturge'] },
  // Core L1-L4
  { id: 'feats:3CPKbiweBRzXAJA9', name: 'Spell Protection Array', target: 'creature', traits: ['arcane', 'manipulate', 'wizard'] },
  { id: 'feats:N8mhYbr5xBI8jydb', name: 'Violent Unleash', target: 'self', traits: ['mindshift', 'occult', 'psychic'] },
  { id: 'feats:ZHPSASbvbbshq1zG', name: 'Leading Dance', target: 'creature', traits: ['bravado', 'move', 'swashbuckler'] },
  { id: 'feats:nCmsylaV144Pr4TZ', name: 'Bestial Snarling', target: 'creature', traits: ['auditory', 'bard', 'emotion', 'fear', 'mental'] },
];
