import {ancestrySourceFacts} from '../../lib/characterSourceFacts';
// Reviewed source heritage IDs. Traits and exact unconditional rule shapes from
// heritages-001.jsonl; the Beastkin restriction and language/access clauses are
// explicitly reviewed from the published description. No inferred physiology.
export const VERSATILE_HERITAGES=[
  {
    "id": "heritages:1oLMOmLpurfWTTff",
    "name": "Nephilim",
    "traits": [
      "nephilim"
    ],
    "requiresHumanoid": false,
    "voidHealing": false,
    "fearSuccess": false,
    "extraLanguages": [],
    "additionalFeatTraits": []
  },
  {
    "id": "heritages:9FlpW1nSczH8f85v",
    "name": "Hungerseed",
    "traits": [
      "oni"
    ],
    "requiresHumanoid": false,
    "voidHealing": false,
    "fearSuccess": false,
    "extraLanguages": [],
    "additionalFeatTraits": []
  },
  {
    "id": "heritages:EKY9v7SF1hVsUdbH",
    "name": "Changeling",
    "traits": [
      "changeling"
    ],
    "requiresHumanoid": false,
    "voidHealing": false,
    "fearSuccess": false,
    "extraLanguages": [],
    "additionalFeatTraits": []
  },
  {
    "id": "heritages:G8jfMayPv4vZvAVr",
    "name": "Sylph",
    "traits": [
      "sylph"
    ],
    "requiresHumanoid": false,
    "voidHealing": false,
    "fearSuccess": false,
    "extraLanguages": [],
    "additionalFeatTraits": []
  },
  {
    "id": "heritages:GAn2cdhBE9Bqa85s",
    "name": "Beastkin",
    "traits": [
      "beastkin",
      "beast"
    ],
    "requiresHumanoid": true,
    "voidHealing": false,
    "fearSuccess": false,
    "extraLanguages": [],
    "additionalFeatTraits": []
  },
  {
    "id": "heritages:Ga7UEU186pjq7LBD",
    "name": "Talos",
    "traits": [
      "talos"
    ],
    "requiresHumanoid": false,
    "voidHealing": false,
    "fearSuccess": false,
    "extraLanguages": [],
    "additionalFeatTraits": [
      "geniekin"
    ]
  },
  {
    "id": "heritages:Gmk7oNITvMVBy78Z",
    "name": "Undine",
    "traits": [
      "amphibious",
      "undine"
    ],
    "requiresHumanoid": false,
    "voidHealing": false,
    "fearSuccess": false,
    "extraLanguages": [],
    "additionalFeatTraits": []
  },
  {
    "id": "heritages:ITgkqfnAOJCbcIys",
    "name": "Oread",
    "traits": [
      "oread"
    ],
    "requiresHumanoid": false,
    "voidHealing": false,
    "fearSuccess": false,
    "extraLanguages": [],
    "additionalFeatTraits": []
  },
  {
    "id": "heritages:N36ZR4lh9eCazDaN",
    "name": "Aiuvarin",
    "traits": [
      "aiuvarin",
      "elf"
    ],
    "requiresHumanoid": false,
    "voidHealing": false,
    "fearSuccess": false,
    "extraLanguages": [],
    "additionalFeatTraits": []
  },
  {
    "id": "heritages:RKz7Z5pefXKiv9JE",
    "name": "Suli",
    "traits": [
      "geniekin",
      "suli"
    ],
    "requiresHumanoid": false,
    "voidHealing": false,
    "fearSuccess": false,
    "extraLanguages": [],
    "additionalFeatTraits": [
      "geniekin"
    ]
  },
  {
    "id": "heritages:Svk2CHwvurK1QQhD",
    "name": "Naari",
    "traits": [
      "naari"
    ],
    "requiresHumanoid": false,
    "voidHealing": false,
    "fearSuccess": false,
    "extraLanguages": [],
    "additionalFeatTraits": []
  },
  {
    "id": "heritages:UaD5VDoFlILEmbyz",
    "name": "Dhampir",
    "traits": [
      "dhampir"
    ],
    "requiresHumanoid": false,
    "voidHealing": true,
    "fearSuccess": false,
    "extraLanguages": [],
    "additionalFeatTraits": []
  },
  {
    "id": "heritages:ZZKZkeSP5TuT62IA",
    "name": "Duskwalker",
    "traits": [
      "duskwalker"
    ],
    "requiresHumanoid": false,
    "voidHealing": false,
    "fearSuccess": false,
    "extraLanguages": [],
    "additionalFeatTraits": []
  },
  {
    "id": "heritages:cbbXIV4QBred4lM5",
    "name": "Dragonblood",
    "traits": [
      "dragonblood"
    ],
    "requiresHumanoid": false,
    "voidHealing": false,
    "fearSuccess": true,
    "extraLanguages": [
      "Draconic"
    ],
    "additionalFeatTraits": []
  },
  {
    "id": "heritages:gKLTlzAVapXTQ86V",
    "name": "Reflection",
    "traits": [
      "reflection"
    ],
    "requiresHumanoid": false,
    "voidHealing": false,
    "fearSuccess": false,
    "extraLanguages": [],
    "additionalFeatTraits": []
  },
  {
    "id": "heritages:jAX7yavR4lNKwDK8",
    "name": "Ardande",
    "traits": [
      "ardande"
    ],
    "requiresHumanoid": false,
    "voidHealing": false,
    "fearSuccess": false,
    "extraLanguages": [],
    "additionalFeatTraits": [
      "geniekin"
    ]
  },
  {
    "id": "heritages:pst4AuNz54K9f6mJ",
    "name": "Fadrim",
    "traits": [
      "fadrim"
    ],
    "requiresHumanoid": false,
    "voidHealing": false,
    "fearSuccess": false,
    "extraLanguages": [],
    "additionalFeatTraits": []
  },
  {
    "id": "heritages:tLd8Qg82AwEbbmgX",
    "name": "Dromaar",
    "traits": [
      "dromaar",
      "orc"
    ],
    "requiresHumanoid": false,
    "voidHealing": false,
    "fearSuccess": false,
    "extraLanguages": [],
    "additionalFeatTraits": []
  }
] as const;
const key=(s:string)=>s.trim().toLowerCase().replace(/[-_]+/g,' ').replace(/\s+/g,' ');
export function versatileHeritage(heritage:string){const h=key(heritage);return VERSATILE_HERITAGES.find(r=>key(r.name)===h||r.name==='Aiuvarin'&&['half elf','aiuvarin (half elf)'].includes(h)||r.name==='Dromaar'&&['half orc','dromaar (half orc)'].includes(h));}
export function versatileHeritageAllowed(ancestry:string,heritage:string):boolean{const r=versatileHeritage(heritage);return !r?.requiresHumanoid||ancestrySourceFacts(ancestry)?.traits.includes('humanoid')===true;}
export function versatileActorTraits(ancestry:string,heritage:string,base:readonly string[]=[]):string[]{const r=versatileHeritage(heritage);return [...new Set([...base,...(r&&versatileHeritageAllowed(ancestry,heritage)?r.traits:[])])];}
