import type { CharacterSheet, Combatant, WeaponAttack } from '../../../types/pf2e';
import { getClassWeaponRank, getWeaponSpecializationBonus } from '../../pf2eClassProgression';

interface AnimalAttack {name:string;die:number;type:string;traits:string[]}
/** Source: class-features:0FtzFbUrN56KA67z, damaging Strike rules.
 * Spider Web's non-damaging repeated-hit state is not fabricated as damage. */
const animals:Record<string,AnimalAttack[]>={
  "ape": [
    {
      "name": "Fist",
      "die": 10,
      "type": "bludgeoning",
      "traits": [
        "grapple",
        "unarmed"
      ]
    }
  ],
  "bear": [
    {
      "name": "Jaws",
      "die": 10,
      "type": "piercing",
      "traits": [
        "unarmed"
      ]
    },
    {
      "name": "Claw",
      "die": 6,
      "type": "slashing",
      "traits": [
        "unarmed",
        "agile"
      ]
    }
  ],
  "cat": [
    {
      "name": "Jaws",
      "die": 10,
      "type": "piercing",
      "traits": [
        "unarmed"
      ]
    },
    {
      "name": "Claw",
      "die": 6,
      "type": "slashing",
      "traits": [
        "unarmed",
        "agile"
      ]
    }
  ],
  "frog": [
    {
      "name": "Jaws",
      "die": 10,
      "type": "bludgeoning",
      "traits": [
        "unarmed"
      ]
    },
    {
      "name": "Tongue",
      "die": 6,
      "type": "bludgeoning",
      "traits": [
        "unarmed",
        "agile"
      ]
    }
  ],
  "wolf": [
    {
      "name": "Jaws",
      "die": 10,
      "type": "piercing",
      "traits": [
        "unarmed",
        "trip"
      ]
    }
  ],
  "bull": [
    {
      "name": "Horn",
      "die": 10,
      "type": "piercing",
      "traits": [
        "unarmed",
        "shove"
      ]
    }
  ],
  "deer": [
    {
      "name": "Antler",
      "die": 10,
      "type": "piercing",
      "traits": [
        "unarmed",
        "grapple"
      ]
    }
  ],
  "shark": [
    {
      "name": "Jaws",
      "die": 10,
      "type": "piercing",
      "traits": [
        "unarmed",
        "grapple"
      ]
    }
  ],
  "snake": [
    {
      "name": "Fangs",
      "die": 10,
      "type": "piercing",
      "traits": [
        "unarmed",
        "grapple"
      ]
    }
  ],
  "ankylosaurus": [
    {
      "name": "Tail",
      "die": 10,
      "type": "bludgeoning",
      "traits": [
        "unarmed",
        "razing"
      ]
    }
  ],
  "ant": [
    {
      "name": "Mandibles",
      "die": 10,
      "type": "piercing",
      "traits": [
        "unarmed",
        "grapple"
      ]
    }
  ],
  "bat": [
    {
      "name": "Fangs",
      "die": 10,
      "type": "piercing",
      "traits": [
        "unarmed"
      ]
    },
    {
      "name": "Wing",
      "die": 4,
      "type": "piercing",
      "traits": [
        "unarmed",
        "parry"
      ]
    }
  ],
  "bird": [
    {
      "name": "Beak",
      "die": 10,
      "type": "piercing",
      "traits": [
        "unarmed"
      ]
    },
    {
      "name": "Talon",
      "die": 6,
      "type": "slashing",
      "traits": [
        "unarmed",
        "agile"
      ]
    }
  ],
  "brontosaurus": [
    {
      "name": "Tail",
      "die": 10,
      "type": "bludgeoning",
      "traits": [
        "unarmed",
        "trip"
      ]
    }
  ],
  "crab": [
    {
      "name": "Big Claw",
      "die": 10,
      "type": "bludgeoning",
      "traits": [
        "unarmed",
        "razing"
      ]
    },
    {
      "name": "Claw",
      "die": 4,
      "type": "slashing",
      "traits": [
        "unarmed",
        "parry"
      ]
    }
  ],
  "crocodile": [
    {
      "name": "Jaws",
      "die": 10,
      "type": "piercing",
      "traits": [
        "unarmed"
      ]
    },
    {
      "name": "Tail",
      "die": 6,
      "type": "bludgeoning",
      "traits": [
        "unarmed",
        "agile"
      ]
    }
  ],
  "orca": [
    {
      "name": "Jaws",
      "die": 8,
      "type": "piercing",
      "traits": [
        "unarmed",
        "forceful"
      ]
    }
  ],
  "scorpion": [
    {
      "name": "Stinger",
      "die": 6,
      "type": "piercing",
      "traits": [
        "unarmed",
        "venomous",
        "reach"
      ]
    },
    {
      "name": "Pincer",
      "die": 4,
      "type": "slashing",
      "traits": [
        "unarmed",
        "parry"
      ]
    }
  ],
  "seal": [
    {
      "name": "Jaws",
      "die": 10,
      "type": "piercing",
      "traits": [
        "unarmed",
        "grapple"
      ]
    }
  ],
  "spider": [
    {
      "name": "Fangs",
      "die": 8,
      "type": "piercing",
      "traits": [
        "unarmed",
        "grapple",
        "venomous"
      ]
    }
  ],
  "tyrannosaurus": [
    {
      "name": "Jaws",
      "die": 8,
      "type": "piercing",
      "traits": [
        "unarmed",
        "deadly-d12"
      ]
    },
    {
      "name": "Tail",
      "die": 6,
      "type": "bludgeoning",
      "traits": [
        "unarmed",
        "agile"
      ]
    }
  ],
  "wasp": [
    {
      "name": "Stinger",
      "die": 4,
      "type": "piercing",
      "traits": [
        "unarmed",
        "backstabber",
        "deadly-d8",
        "venomous"
      ]
    }
  ]
};
export function recordedAnimalInstinct(instinct:string):string|undefined{
 const m=instinct.match(/animal instinct\s*\(\s*([a-z]+)\s*\)/i);
 return m&&Object.hasOwn(animals,m[1].toLowerCase())?m[1].toLowerCase():undefined;
}
type InstinctOwner=Partial<Pick<Combatant,'className'|'playerSubclass'|'playerSpecials'|'conditions'>>;
export function bestialRageActive(actor:InstinctOwner):boolean{
 return actor.className?.trim().toLowerCase()==='barbarian'&&
  /animal instinct/i.test([actor.playerSubclass,...(actor.playerSpecials??[])].join(' '))&&
  !!actor.conditions?.some(c=>c.name==='Raging');
}
export function bestialWeaponAvailable(actor:InstinctOwner,weapon:WeaponAttack):boolean{
 if(weapon.bestialRageAttack)return bestialRageActive(actor);
 return !bestialRageActive(actor)||weapon.traits.some(t=>t.toLowerCase()==='unarmed');
}
export function bestialRageWeapons(pc:Pick<CharacterSheet,'className'|'subclass'|'specials'|'weapons'|'attributes'|'level'>):WeaponAttack[]{
 if(pc.className.toLowerCase()!=='barbarian')return [];
 const animal=recordedAnimalInstinct([pc.subclass,...(pc.specials??[])].join(' '));
 if(!animal)return [];
 // Only an explicitly modeled unarmed baseline can carry handwraps/runes.
 const fist=pc.weapons.find(w=>w.traits.some(t=>t.toLowerCase()==='unarmed')&&/\bfist\b/i.test(w.name));
 const rank=getClassWeaponRank(pc.className,pc.level,'unarmed','brawling',undefined,pc.subclass);
 return animals[animal].map((a,i)=>{
  const existing=pc.weapons.find(w=>w.traits.some(t=>t.toLowerCase()==='unarmed')&&w.name.trim().toLowerCase()===a.name.toLowerCase());
  const die=pc.level>=7?Math.min(12,a.die+2):a.die;
  const base=existing??fist;
  return {id:'bestial:'+animal+':'+i,name:'Bestial '+a.name,group:'brawling',bestialRageAttack:true,
   attackBonus:pc.attributes.str+rank+pc.level+(base?.potency??0),attackAttribute:'str',potency:base?.potency,
   striking:base?.striking,damageDice:base?.damageDice??1,damageDie:die,
   damageBonus:pc.attributes.str+getWeaponSpecializationBonus(pc.className,pc.level,rank),damageType:a.type,
   propertyRunes:base?.propertyRunes??[],damageSourceInventory:base?.damageSourceInventory,
   isRanged:false,reachFt:a.traits.includes('reach')?10:5,reload:0,loaded:true,handsRequired:0,attackHands:0,traits:[...a.traits]};
 });
}
