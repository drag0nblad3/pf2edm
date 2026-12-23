// Reviewed subset of source Strike rules, not an interpreter for arbitrary rules.
import {readFileSync,writeFileSync} from 'node:fs';
const reviewed={
  "heritages:2cii5ZkBsJ4DYdd2": {
    "id": "cactus-spine",
    "name": "Spine"
  },
  "heritages:4PlxFnLXnjoGyHfa": {
    "name": "Prickly Vine"
  },
  "heritages:9FlpW1nSczH8f85v": {
    "name": "Horns"
  },
  "heritages:9Iu1gFEuvVz9zaYU": {
    "name": "Spine"
  },
  "heritages:BDBzVaZx3GfZXs5b": {
    "name": "Claw",
    "group": "brawling"
  },
  "heritages:CkrTRdLfDDDUOCqP": {
    "name": "Quill",
    "group": "brawling"
  },
  "heritages:Kq3k1Z6IWGVsLrmg": {
    "name": "Jaws"
  },
  "heritages:MUujYQYWg6PNVaaN": {
    "name": "Talon"
  },
  "heritages:WaCn0mcivFv1omNK": {
    "id": "strongjaw-jaws",
    "name": "Jaws"
  },
  "heritages:Wk4HyaZtC1j221i1": {
    "name": "Jaws"
  },
  "heritages:XQp3uReCgoXS8hCJ": {
    "name": "Hoof"
  },
  "heritages:a6F2WjYU8D0suT8T": {
    "id": "razortooth-jaws",
    "name": "Jaws"
  },
  "heritages:bLhIBwqdjTiVJ5qm": {
    "id": "catfolk-claw",
    "name": "Claw"
  },
  "heritages:iOREr80Q0SsvPP8B": {
    "name": "Tail"
  },
  "heritages:qM566kCXljkOpocA": {
    "name": "Talon"
  },
  "heritages:x5S4MNQ0aqUmgHcC": {
    "name": "Claw"
  },
  "heritages:xuKHmsjBfSl5dTee": {
    "name": "Claw"
  },
  "heritages:y6htNyQZSXRN1nqr": {
    "name": "Horns"
  },
  "heritages:wB8xiQB4RDbzOOvR": {
    "choices": { "claw": "Claw", "horn": "Horn", "tail": "Tail", "wing": "Wing" }
  },
  "ancestry-features:LhgVj9GhPsXGfwAM": {
    "name": "Horns",
    "ancestry": "Sarangay"
  },
  "ancestry-features:NfkxFWUeG6g41e8w": {
    "name": "Claw",
    "ancestry": "Lizardfolk"
  },
  "ancestry-features:PCLnnWPbiiSzrxEo": {
    "name": "Jaws",
    "ancestry": "Dragonet"
  },
  "ancestry-features:hUpYTsbLcBg4UcVp": {
    "name": "Horns",
    "ancestry": "Minotaur"
  },
  "ancestry-features:jS8GamSTl8yMLL4F": {
    "name": "Fangs",
    "ancestry": "Nagaji",
    "excludeHeritage": "Sacred Nagaji"
  },
  "ancestry-features:jatezR4bENwhC6GL": {
    "name": "Jaws",
    "ancestry": "Kholo"
  },
  "ancestry-features:qJD3PJdoSXFrZEwr": {
    "name": "Beak",
    "ancestry": "Tengu"
  },
  "ancestry-features:sW4ObB8wyLPPYvGj": {
    "name": "Jaws",
    "ancestry": "Ratfolk"
  }
};
function projectNaturalStrikes(records,reviewed){
 // A heritage that offers a choice of attack publishes one Strike per answer.
 return Object.entries(reviewed).flatMap(([sourceId,row])=>Object.entries(row.choices??{'':row.name}).map(([choice,name])=>{
  const review={...row,name};
  const root=records.find(x=>x.id===sourceId);
  if(!root)throw Error("Missing reviewed source: "+sourceId);
  const rules=root.system.rules.filter(r=>r.key==='Strike'&&(!choice||r.slug===choice));
  if(rules.length!==1)throw Error("Ambiguous reviewed Strike: "+sourceId);
  const r=rules[0],d=r.damage?.base,group=r.group??review.group,range=r.range?.increment;
  const option=root.system.rules.find(r=>r.key==='ChoiceSet')?.rollOption;
  const expectedPredicate=choice?[option+':'+choice]:review.excludeHeritage?[{not:'self:heritage:'+review.excludeHeritage.toLowerCase().replace(/ /g,'-')}]:[];
  if(JSON.stringify(r.predicate??[])!==JSON.stringify(expectedPredicate)||r.category&&r.category!=='unarmed'||!d||d.dice!==1||!/^d(4|6|8|10|12)$/.test(d.die)||!['brawling','dart'].includes(group)||range!==undefined&&(!Number.isSafeInteger(range)||range<=0)||!Array.isArray(r.traits))throw Error("Unsupported reviewed Strike: "+sourceId);
  const traits=[...new Set([...r.traits,'unarmed'])].map(t=>t.replace(/^versatile-([bps])$/,'versatile $1')).sort();
  return {sourceId,ancestry:review.ancestry??root.system.ancestry?.name??null,heritage:root.pack==='heritages'?root.name:null,id:review.id??sourceId.split(':')[1],name:review.name,die:Number(d.die.slice(1)),type:d.damageType,group,traits,...(range?{range}:{}),...(review.excludeHeritage?{excludeHeritage:review.excludeHeritage}:{}),...(choice?{choice}:{})};
 }));
}
const root=new URL('../',import.meta.url);
const read=n=>readFileSync(new URL('data/pf2e-source/'+n+'-001.jsonl',root),'utf8').trim().split('\n').map(JSON.parse);
const target=new URL('src/data/characterBuilder/ancestryNaturalStrikes.json',root);
const generated=JSON.stringify(projectNaturalStrikes([...read('heritages'),...read('ancestry-features')],reviewed),null,2)+'\n';
if(process.argv.includes('--check')){if(readFileSync(target,'utf8')!==generated)throw Error('Ancestry natural Strike projection is stale');}else writeFileSync(target,generated);
