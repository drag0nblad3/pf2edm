import type {ClassOption} from './types';
import {GUNSLINGER_WAYS} from '../../lib/gunslingerWays';
import {NECROMANCER_SUBCLASSES} from '../../lib/rules/spellcasting/necromancerChoices';
export const additionalClassOptions:ClassOption[]=[
  {
    // Pathfinder Battlecry!, classes:1L7geK3aoosye3Xj. No subclass.
    name: 'Guardian', hpPerLevel: 12, keyAbilities: ['str'], subclasses: [''],
    perceptionRank: 2, saves: { fortitude: 4, reflex: 2, will: 4 },
    weaponProfLvl1: 2, armorProfLvl1: 2, baseTrainedSkills: 3, autoSkills: ['athletics'],
    autoFeats: ["Guardian's Armor", "Guardian's Techniques", 'Taunt', 'Shield Block'],
    recommendedFeats: ['Shielded Taunt', 'Hampering Sweeps', 'Stomp Ground', 'Toughness'],
    defaultWeaponId: 'longsword', defaultArmorId: 'breastplate', defaultShieldId: 'steel_shield',
    portraitColor: '#8297A6',
    roleSummary: 'Armored protector with 12 HP per level and physical resistance. Taunt and Intercept Attack support ordinary native weapon attacks. Additional restricted reactions and other hostile action or damage routes remain incomplete.',
  },
  {
    // Pathfinder Battlecry!, classes:Oyee5Ds9uwYLEkD0. No subclass.
    name:'Commander',hpPerLevel:8,keyAbilities:['int'],subclasses:[''],
    perceptionRank:4,saves:{fortitude:2,reflex:4,will:4},
    weaponProfLvl1:2,armorProfLvl1:2,baseTrainedSkills:2,autoSkills:['society'],
    autoFeats:["Commander's Banner",'Tactics','Drilled Reactions','Shield Block'],
    recommendedFeats:['Toughness','Battle Medicine'],
    defaultWeaponId:'longsword',defaultArmorId:'breastplate',defaultShieldId:'steel_shield',
    portraitColor:'#8B7460',
    roleSummary:'Intelligence-based battlefield leader. Recommended tactic folio and Warfare Lore acquired; banner aura, squad drill and tactic execution remain manual.',
  },
  {
    name:'Gunslinger',hpPerLevel:8,keyAbilities:['dex'],subclasses:GUNSLINGER_WAYS,
    subclassLabel:"Gunslinger's way",perceptionRank:4,saves:{fortitude:4,reflex:4,will:2},
    weaponProfLvl1:2,armorProfLvl1:2,baseTrainedSkills:3,autoSkills:[],
    autoFeats:["Gunslinger's Way","Slinger's Precision"],
    recommendedFeats:['Crossbow Crack Shot','Toughness','Battle Medicine'],
    defaultWeaponId:'crossbow',defaultArmorId:'studded_leather',defaultShieldId:'none',
    portraitColor:'#A48761',
    roleSummary:'Crossbow specialist. Sniper and Vanguard way acquisition and rank progression are available; deed, special reload and precision execution remain incomplete.',
  },
  {
    name:'Necromancer',hpPerLevel:8,keyAbilities:['int'],subclasses:NECROMANCER_SUBCLASSES,
    subclassLabel:'Fatal method — Grim fascination',perceptionRank:2,saves:{fortitude:4,reflex:2,will:2},
    weaponProfLvl1:2,armorProfLvl1:2,baseTrainedSkills:2,autoSkills:['occultism'],
    tradition:'occult',castingType:'prepared',spellcastingAbility:'int',
    autoFeats:['Fatal Method','Undead Lore','Mastery of Life and Death','Necromancer Spellcasting','Grim Fascination','Grave Spells'],
    recommendedFeats:['Reach Spell','Cantrip Expansion'],
    defaultWeaponId:'staff',defaultArmorId:'leather',defaultShieldId:'none',
    portraitColor:'#726581',roleSummary:'Occult prepared caster with a personal dirge. Fatal method, fascination and grave spells are acquired; thrall lifecycle and grave spell execution remain incomplete.',
  },
];
