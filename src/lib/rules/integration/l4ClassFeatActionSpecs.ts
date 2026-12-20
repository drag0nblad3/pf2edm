export const L4_CLASS_FEAT_EFFECT = 'class.l4-feat-action';

export interface L4ActionSpec {
  readonly id: string;
  readonly name: string;
  readonly target: 'self' | 'creature';
  readonly traits: readonly string[];
  readonly cost?: 1 | 2;
}

/**
 * Leaf-only manifest of L1-L4 class and archetype feat actions registered through ActionResolver.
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
  { id: 'feats:8uyo7y5zqRUT1kbt', name: 'Recharging Flurry', target: 'self', traits: ['magus'], cost: 2 },
  // Thaumaturge
  { id: 'feats:fUR72e3t7p2IcqqG', name: 'Divine Disharmony', target: 'creature', traits: ['esoterica', 'manipulate', 'thaumaturge'] },
  { id: 'feats:oQVp2UhXVBcELma5', name: 'Root to Life', target: 'creature', traits: ['manipulate', 'thaumaturge'] },
  // Core L1-L4
  { id: 'feats:3CPKbiweBRzXAJA9', name: 'Spell Protection Array', target: 'creature', traits: ['arcane', 'manipulate', 'wizard'] },
  { id: 'feats:N8mhYbr5xBI8jydb', name: 'Violent Unleash', target: 'self', traits: ['mindshift', 'occult', 'psychic'] },
  { id: 'feats:ZHPSASbvbbshq1zG', name: 'Leading Dance', target: 'creature', traits: ['bravado', 'move', 'swashbuckler'] },
  { id: 'feats:nCmsylaV144Pr4TZ', name: 'Bestial Snarling', target: 'creature', traits: ['auditory', 'bard', 'emotion', 'fear', 'mental'] },
  // Marshal (#1132)
  { id: 'feats:bvOsJNeI0ewvQsFa', name: 'Inspiring Marshal Stance', target: 'self', traits: ['archetype', 'aura', 'concentrate', 'stance'] },
  { id: 'feats:R7c4PyTNkZb0yvoT', name: 'Dread Marshal Stance', target: 'self', traits: ['archetype', 'aura', 'concentrate', 'stance'] },
  { id: 'feats:4Y7wKFogGB0LZ5ZA', name: 'Steel Yourself!', target: 'creature', traits: ['archetype', 'auditory', 'concentrate', 'emotion', 'mental'] },
  { id: 'feats:zbnL5OP4zVaNFcq8', name: 'Snap Out of It! (Marshal)', target: 'creature', traits: ['archetype', 'auditory', 'concentrate', 'emotion', 'mental'] },
  { id: 'feats:BtZJJClWCpc31Ven', name: 'Push Back the Dead!', target: 'creature', traits: ['archetype', 'auditory', 'concentrate', 'emotion', 'mental'] },
  // Commander (#1138)
  { id: 'feats:xEeCaJsQeDtRAVk1', name: 'Plant Banner', target: 'self', traits: ['commander', 'manipulate'] },
  { id: 'feats:L2mQO4q8nPdUDVjO', name: "Banner's Inspiration", target: 'self', traits: ['auditory', 'commander', 'concentrate', 'emotion', 'mental'] },
  // Kineticist (#1140)
  { id: 'feats:XJCsa3UbQtsKcqve', name: 'Thermal Nimbus', target: 'self', traits: ['fire', 'impulse', 'kineticist', 'primal', 'stance'] },
  // Batch 3 (#1136/#1137)
  { id: 'feats:hLchognQOno3KWr1', name: 'Bodyguard', target: 'creature', traits: ['guardian'] },
  { id: 'feats:IQGx2nSNsyPGtzYt', name: 'Shielded Attrition', target: 'self', traits: ['guardian'] },
  { id: 'feats:bPMYOiiqhrb098s6', name: 'Call Implement', target: 'self', traits: ['concentrate', 'esoterica', 'manipulate', 'thaumaturge'] },
  { id: 'feats:uWGpR5hfYS9znnxr', name: 'Scatter Swarm', target: 'creature', traits: ['manipulate', 'witch'] },
  { id: 'feats:WtZ5I3ZSERE3hiW0', name: 'Burning Cascade', target: 'self', traits: ['arcane', 'magus'] },
];
