export const SPELL_POOL_BY_TRADITION: Record<
  'arcane' | 'divine' | 'occult' | 'primal',
  { cantrips: string[]; rank1: string[]; rank2: string[]; rank3: string[] }
> = {
  arcane: {
    cantrips: ['Electric Arc', 'Ignition', 'Telekinetic Projectile', 'Needle Darts', 'Frostbite', 'Caustic Blast', 'Light', 'Shield'],
    rank1: ['Force Barrage', 'Breathe Fire', 'Fear', 'Grease', 'Sure Strike', 'Runic Weapon', 'Summon Construct', 'Summon Animal'],
    rank2: ['Darkness', 'Acid Grip', 'Hydraulic Push', 'Summon Elemental', 'Summon Construct'],
    rank3: ['Fireball', 'Lightning Bolt', 'Haste', 'Slow', 'Summon Elemental'],
  },
  divine: {
    cantrips: ['Vitality Lash', 'Void Warp', 'Needle Darts', 'Daze', 'Guidance', 'Light', 'Shield'],
    rank1: ['Heal', 'Harm', 'Bless', 'Fear', 'Command', 'Runic Weapon', 'Summon Undead'],
    rank2: ['Darkness', 'Heal', 'Sound Burst', 'Summon Undead'],
    rank3: ['Heal', 'Harm', 'Heroism', 'Fireball'],
  },
  occult: {
    cantrips: ['Telekinetic Projectile', 'Needle Darts', 'Daze', 'Void Warp', 'Guidance', 'Light', 'Shield'],
    rank1: ['Soothe', 'Force Barrage', 'Fear', 'Command', 'Bless', 'Sure Strike', 'Summon Fey'],
    rank2: ['Darkness', 'Soothe', 'Summon Fey', 'Invisibility'],
    rank3: ['Slow', 'Haste', 'Soothe', 'Vampiric Feast'],
  },
  primal: {
    cantrips: ['Electric Arc', 'Ignition', 'Frostbite', 'Caustic Blast', 'Vitality Lash', 'Guidance', 'Light', 'Shield'],
    rank1: ['Heal', 'Breathe Fire', 'Hydraulic Push', 'Grease', 'Fear', 'Summon Animal', 'Summon Fey'],
    rank2: ['Heal', 'Summon Elemental', 'Summon Animal', 'Darkness'],
    rank3: ['Fireball', 'Lightning Bolt', 'Haste', 'Slow', 'Heal', 'Summon Elemental'],
  },
};
