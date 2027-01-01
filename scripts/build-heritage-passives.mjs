// Fixed source-structured heritage mechanics. Conditional and choice rules remain manual.
import {readFileSync,writeFileSync} from 'node:fs';
const replacementSkills=[
  "Kanchil",
  "Sweetbreath Kholo",
  "Roaming Minotaur",
  "Frightful Goloma",
  "Laborer Android",
  "Impersonator Android",
  "Artisan Android",
  "Enchanting Lily",
  "Polychromatic Anadi",
  "Jinkin Gremlin",
  "Surgewise Fleshwarp",
  "Wisp Fetchling",
  "Anvil Dwarf",
  "Stalker Minotaur",
  "Ant Kholo",
  "Prismatic Vishkanya"
];
const reviewedGrants={
  "Caveclimber Kobold": [
    "Combat Climber"
  ],
  "Tailed Goblin": [
    "Combat Climber"
  ],
  "Trogloshi": [
    "Crystal Luminescence"
  ],
  "Runtboss Hobgoblin": [
    "Group Coercion"
  ],
  "Shadow of the Courtier": [
    "Impressive Performance"
  ],
  "Frightful Goloma": [
    "Intimidating Glare"
  ],
  "Pine Leshy": [
    "Combat Climber"
  ],
  "Laborer Android": [
    "Hefty Hauler"
  ],
  "Hold-Scarred Orc": [
    "Diehard"
  ],
  "Cliffscale Lizardfolk": [
    "Combat Climber"
  ],
  "Sturdy Skeleton": [
    "Diehard"
  ],
  "Defensive Automaton": [
    "Toughness"
  ],
  "Shoreline Strix": [
    "Underwater Marauder"
  ],
  "Tunnel Rat": [
    "Quick Squeeze"
  ],
  "Polychromatic Anadi": [
    "Impressive Performance"
  ],
  "Jinkin Gremlin": [
    "Snare Crafting"
  ],
  "Nine Lives Catfolk": [
    "Diehard"
  ],
  "Surgewise Fleshwarp": [
    "Oddity Identification"
  ],
  "Scavenger Strix": [
    "Forager"
  ],
  "Wisp Fetchling": [
    "Quick Squeeze"
  ],
  "Keeper Jotunborn": [
    "Survey Wildlife"
  ],
  "Empty Sky Kitsune": [
    "Kitsune Spell Familiarity"
  ],
  "Compact Skeleton": [
    "Quick Squeeze"
  ],
  "Battle-Ready Orc": [
    "Intimidating Glare"
  ],
  "Respite of a Thousand Roofs": [
    "Improvise Tool"
  ],
  "Thalassic Azarketi": [
    "Underwater Marauder"
  ],
  "Shortshanks Hobgoblin": [
    "Ride"
  ],
  "Prismatic Vishkanya": [
    "Fascinating Performance"
  ],
  "Deep Orc": [
    "Combat Climber"
  ]
};
function projectPassives(records,replacementSkills,reviewedGrants){
 const skills=['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'];
 const sizes={tiny:'Tiny',sm:'Small',small:'Small',med:'Medium',medium:'Medium',lg:'Large',large:'Large',huge:'Huge',grg:'Gargantuan',gargantuan:'Gargantuan'};
 const damageTypes=['acid','cold','electricity','fire','force','mental','poison','sonic','spirit','vitality','void','bludgeoning','piercing','slashing'];
 const output=[];
 for(const root of records){
  const s=root.system,row={sourceId:root.id,ancestry:s.ancestry?.name??null,heritage:root.name};
  for(const r of s.rules){
   if(r.predicate?.length)continue;
   if(r.key==='CreatureSize'&&sizes[r.value])row.size=sizes[r.value];
   if(r.key==='BaseSpeed'&&r.selector==='land'&&Number.isSafeInteger(r.value)&&r.value>0)row.landSpeed=r.value;
   if(r.key==='FlatModifier'&&r.selector==='land-speed'&&(r.type??'untyped')==='untyped'&&Number.isSafeInteger(r.value))row.landSpeedBonus=r.value;
   if(r.key==='ActiveEffectLike'&&r.path==='system.attributes.ancestryhp'&&['override','upgrade'].includes(r.mode)&&Number.isSafeInteger(r.value)&&r.value>0)row.hp={mode:r.mode,value:r.value};
   if(r.key==='Resistance'&&damageTypes.includes(r.type)&&!r.exceptions?.length&&!r.doubleVs?.length){
    const value=r.value==='max(1,floor(@actor.level/2))'?'half-min1':r.value==='floor(@actor.level/2)'?'half':Number.isSafeInteger(r.value)&&r.value>=0?r.value:null;
    if(value!==null)(row.resistances??=[]).push({type:r.type,value});
   }
   if(r.key==='ActiveEffectLike'&&r.mode==='upgrade'&&r.value===1){
    const match=/^system\.skills\.([a-z]+)\.rank$/.exec(r.path??'');
    if(match&&skills.includes(match[1]))(row.skills??=[]).push({skill:match[1],replacement:replacementSkills.includes(root.name)});
   }
   if(r.key==='GrantItem'&&typeof r.uuid==='string'&&r.uuid.startsWith('Compendium.pf2e.feats-srd.Item.')){
    const feat=r.uuid.split('.Item.')[1];if(reviewedGrants[root.name]?.includes(feat))(row.feats??=[]).push(feat);
   }
  }
  if(Object.keys(row).length>3)output.push(row);
 }
 for(const [heritage,feats] of Object.entries(reviewedGrants))if(!feats.every(f=>output.some(row=>row.heritage===heritage&&row.feats?.includes(f))))throw Error('Missing reviewed grant: '+heritage);
 return output.sort((a,b)=>a.heritage.localeCompare(b.heritage,'en'));
}
const root=new URL('../',import.meta.url);
const rows=readFileSync(new URL('data/pf2e-source/heritages-001.jsonl',root),'utf8').trim().split('\n').map(JSON.parse);
const target=new URL('src/data/characterBuilder/heritagePassives.json',root);
const generated=JSON.stringify(projectPassives(rows,replacementSkills,reviewedGrants),null,2)+'\n';
if(process.argv.includes('--check')){if(readFileSync(target,'utf8')!==generated)throw Error('Heritage passive projection is stale');}else writeFileSync(target,generated);
