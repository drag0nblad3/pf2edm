import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
export const revision='7d3884d3ef447afbb4434ec4d0802cceaa615ac7';
/** Creatures requested for shared encounters that Monster Core and NPC Core do not
 * reprint. Only these leave the older packs, so nothing has two versions. */
export const picks={
 'pathfinder-bestiary':{X03vq2RWi2jiA6Ri:'Owlbear',uQBOJfjtzEXvpLQz:'Ochre Jelly',saEPHCN5lDiylb5H:'Black Pudding',t4bHhZBBDUyVzEmf:'Iron Golem',S35DifoycBwkxaGq:'Demilich'},
 'pathfinder-bestiary-2':{V6OBYa51VcehPj22:'Gray Ooze','7UBCht1tQfeba2Ih':'Wood Golem',hIWzgjW2E2K6ImPA:'Bog Mummy',h4SZ3U9at7aT0ASv:'Spirit Naga',e0PXAtnDnJo4ggFX:'Vrykolakas Ancient',tu31BdhnxNknt7kK:'Marut',cPX0NmB242FqSRxa:'Grendel',r3yLNfqS00g8sdrT:'Duneshaker Solifugid',GBBVBEAsznP8A5gv:'Leydroth',xfcFXLbadD3KdlHW:'Lerritan'},
 'pathfinder-bestiary-3':{ULfACJrDBnZLNBKj:'Terra-Cotta Soldier',QWx9cIVUeP7dMOez:'Roiling Incant (Evocation)','6OxiStysMq65xKgS':'Kongamato',AybyC0n2CWNbXAbK:'Popobawa',d5UfBtz09fOXKSmr:'Nemhaith',V9SxfxUgljJR9xx5:'Hatred Siktempora'},
 'lost-omens-bestiary':{hbvxQn0T0m4WoAmZ:'Karina',As0M3PvmrR2055pk:'Asanbosam',NvyAvzxxfb8XEQr2:'Grootslang',NgxX7OjbK40eRFde:'Sovereign Dragon (Adult)'},
 'feybound-bestiary':{BbIyNJDPkGKLK0Rt:'Vexgit'},
};
export const packs=['pathfinder-monster-core','pathfinder-monster-core-2','pathfinder-npc-core','strength-of-thousands-bestiary',...Object.keys(picks)];
const finite=x=>typeof x==='number'&&Number.isFinite(x);
const list=x=>Array.isArray(x)?x:[];
const clean=x=>String(x??'').replace(/@UUID\[[^\]]*\]\{([^}]+)\}/g,'$1').replace(/@Localize\[([^\]]+)\]/g,(_,k)=>'[Reference: '+k.split('.').at(-1)+']').replace(/<\/(?:p|li|tr)>/gi,'\n').replace(/<[^>]+>/g,'').replace(/&amp;/g,'&').replace(/&nbsp;/g,' ').trim();
// Retain mechanical source data without copying actor lore or art. This is
// source evidence, not a second executable rules implementation.
export function creatureRawRules(d){
  const system=structuredClone(d.system??{});
  if(system.details)for(const k of ['publicNotes','privateNotes','blurb','description','biography'])delete system.details[k];
  const itemRecord=v=>({id:v._id,name:v.name,type:v.type,system:structuredClone(v.system??{}),...(Array.isArray(v.items)?{items:v.items.map(itemRecord)}:{})});
  return {system,items:list(d.items).map(itemRecord)};
}
export function creatureMechanicalFacts(d){
  const s=d.system??{},a=s.attributes??{};
  return {
    attributes:Object.fromEntries(Object.entries(s.abilities??{}).filter(([,v])=>finite(v?.mod)).map(([k,v])=>[k,v.mod])),
    alternateSpeeds:structuredClone(list(a.speed?.otherSpeeds)),
    languages:structuredClone(list((s.details?.languages??s.languages)?.value)),
    sourceDefenses:{weaknesses:structuredClone(list(a.weaknesses)),resistances:structuredClone(list(a.resistances)),immunities:structuredClone(list(a.immunities))}
  };
}
/** Shields whose stat block changes how they work, so the item's own numbers
 * would play them wrongly. */
const shieldsWithOwnRules=new Map([
  ['pathfinder-monster-core:NqbaJG3tPG0NGJud',"Shield Arm: damage beyond Hardness never harms the shield"],
  ['pathfinder-npc-core:3edjm6pFh3JhZHah','Modular Prostheses: the hand becomes a shield only after an action']
]);
/** The one shield a creature holds, when its printed numbers are complete and
 * every weapon it carries can be used beside it. Shields that take their
 * numbers from a rune or material, and creatures that also carry a two-handed
 * weapon (nothing would track the swap), have no fact here. */
function creatureShield(source){
  const items=list(source.items),shields=items.filter(i=>i.type==='shield'),s=shields[0]?.system;
  if(shields.length!==1||shieldsWithOwnRules.has(source.id))return;
  const hands=i=>i.system?.equipped?.carryType==='held'?i.system.equipped.handsHeld:0,weapons=items.filter(i=>i.type==='weapon');
  if(hands(shields[0])!==1||s.quantity>1||s.runes?.reinforcing||s.material?.type||s.hp?.value!==s.hp?.max)return;
  if(![s.acBonus,s.hardness,s.hp?.max].every(n=>Number.isSafeInteger(n)&&n>0))return;
  if(weapons.some(w=>w.system.usage?.value!=='held-in-one-hand')||items.reduce((n,i)=>n+(i===shields[0]||weapons.includes(i)?hands(i):0),0)>2)return;
  return {equipmentSourceId:shields[0].id,name:shields[0].name,acBonus:s.acBonus,hardness:s.hardness,maxHp:s.hp.max};
}
/** The whole creature-facts record of one archived creature. */
const METAL=/^(?:iron|steel|adamantine|orichalcum|cold[ -]iron|silver|dawnsilver|brass|bronze|copper|gold|tin|metal)$/i;
/** "Wearing metal armor or made of metal": plate, chain, or armor of a named metal; or a construct named for its metal. */
function ofMetal(source){
 const worn=(source.items??[]).some(i=>i.type==='armor'&&(['chain','plate'].includes(i.system.group)&&!i.system.material?.type||METAL.test(i.system.material?.type??'')));
 return worn||list(source.system.traits?.value).includes('construct')&&source.name.split(/[\s,()]+/).some(word=>METAL.test(word));
}
export function creatureFacts(source){
  const shield=creatureShield(source);
  return {...creatureMechanicalFacts({system:source.system}),...(shield?{shield}:{}),...(ofMetal(source)?{metal:true}:{})};
}
/** Source-only recovery for an explicit trait range on an otherwise range-less
 * thrown Strike. Do not infer range from the weapon's name or collapse two
 * distinct published Strike occurrences into one. */
export function traitOnlyThrownRange(system){
  const traits=list(system?.traits?.value);
  if(system?.range!==null||traits.some(t=>/^range(?:-increment)?-/.test(t)))return;
  const thrown=traits.filter(t=>/^thrown-/.test(t));
  if(thrown.length!==1||!/^thrown-[1-9][0-9]*$/.test(thrown[0]))return;
  const range=Number(thrown[0].slice(7));
  return Number.isSafeInteger(range)&&range>0?range:undefined;
}
// The review opt-in is intentionally not used by the committed runtime
// importer until thrown attacks have a shared physical expenditure owner.
export function convert(d,pack,{includeRawRules=false,reviewTraitOnlyThrown=false}={}){
  const s=d.system??{},a=s.attributes??{},p=s.details?.publication??{};
  if(Object.hasOwn(picks,pack)&&!Object.hasOwn(picks[pack],d._id))return null;
  if(d.type!=='npc'||!['ORC','OGL'].includes(p.license)||!d._id||!d.name)return null;
  const level=s.details?.level?.value,hp=a.hp?.max??a.hp?.value,ac=a.ac?.value,speed=a.speed?.value,perception=s.perception?.mod??a.perception?.value;
  const saves=Object.fromEntries(['fortitude','reflex','will'].map(k=>[k,s.saves?.[k]?.value]));
  if(![level,hp,ac,speed,perception,...Object.values(saves)].every(finite)||hp<=0)return null;
  const notes=[],strikes=[],abilities=[],spells=[];
  const traits=list(s.traits?.value),senses=list(s.perception?.senses).map(x=>({type:x.type,range:x.range,acuity:x.acuity}));
  const skills=Object.fromEntries(Object.entries(s.skills??{}).map(([k,v])=>[k,v.base??v.value]).filter(([,v])=>finite(v)));
  const defense=(xs,kind)=>list(xs).flatMap(x=>{
    if(!x?.type)return [];
    if(x.exceptions?.length||x.doubleVs?.length||/^(all-damage|physical|non-magical|critical-hits)$/.test(x.type)){
      notes.push('Review '+kind+': '+x.type+' '+(x.value??'')+' (conditional or broad defense).');return [];
    }
    return kind==='immunity'?[x.type]:finite(x.value)?[{type:x.type,value:x.value}]:[];
  });
  const weaknesses=defense(a.weaknesses,'weakness'),resistances=defense(a.resistances,'resistance'),immunities=defense(a.immunities,'immunity');
  if(a.speed?.otherSpeeds?.length)notes.push('Alternate movement modes require adjudication.');
  if(a.ac?.details||a.allSaves?.value||Object.values(s.saves??{}).some(x=>x.saveDetail))notes.push('Conditional AC/save modifiers require adjudication.');
  if(!['tiny','sm','med'].includes(s.traits?.size?.value??'med'))notes.push('Large creature footprint requires adjudication.');
  for(const item of list(d.items)){
    const x=item.system??{},t=list(x.traits?.value);
    if(item.type==='melee'){
      const attackEffects=list(x.attackEffects?.value);
      const damageComponents=Object.values(x.damageRolls??{}).map(v=>({formula:v.damage,type:v.damageType,category:v.category}));
      // A Strike whose only damage is persistent deals none at once. One whose other
      // effects need more than that damage is left to the ability that owns them.
      const only=damageComponents.length===1&&damageComponents[0].category==='persistent';
      // "While a creature is taking persistent piercing damage from the ...'s tendril Strike, it is also Clumsy 1."
      for(const effect of attackEffects){
        const told=list(d.items).find(i=>i.type==='action'&&i.name.toLowerCase().replace(/[^a-z0-9]+/g,'-')===effect);
        const says=/While a creature is taking persistent (\w+) damage from [^.]*? (\w+) Strike\b[^.]*, it is also (?:\w+\{)?(Clumsy|Enfeebled|Stupefied) (\d)/i.exec(clean(String(told?.system?.description?.value??'').replace(/@UUID\[[^\]]*\.([^\].]+)\]/g,'$1')));
        const row=says&&says[2].toLowerCase()===item.name.toLowerCase()&&damageComponents.find(v=>v.category==='persistent'&&v.type===says[1]);
        if(row)row.whilePersistent={name:says[3],value:+says[4],entry:effect};
      }
      const alone=only&&attackEffects.every(e=>damageComponents[0].whilePersistent?.entry===e);
      const m=alone?[,0,4,0]:/^(\d+)d(\d+)([+-]\d+)?$/i.exec(String(damageComponents[0]?.formula??'').replace(/\s+/g,''));
      const range=x.range?.increment??x.range?.max??(reviewTraitOnlyThrown?traitOnlyThrownRange(x):undefined)??Number(t.find(v=>/^range-increment-\d+$/.test(v))?.split('-').at(-1)??0);
      const isRanged=Boolean(x.range||range||t.some(v=>/^range-\d+$|^thrown-\d+$/.test(v)));
      if(!m||!finite(x.bonus?.value)||!damageComponents[0]?.type||damageComponents[0].category&&!alone||(isRanged&&!(range>0))){notes.push('Unsupported strike: '+item.name);continue;}
      if(damageComponents.length>1||attackEffects.length||x.rules?.length)notes.push('Review additional damage/effects on '+item.name+'.');
      if(x.range?.max&&!x.range?.increment)notes.push('Review fixed maximum range on '+item.name+'.');
      const reach=t.find(v=>/^reach-\d+$/.test(v)),reload=t.find(v=>/^reload-\d+$/.test(v));
      strikes.push({id:item._id??String(strikes.length),name:item.name,attackBonus:x.bonus.value,damageDice:+m[1],damageDie:+m[2],damageBonus:+(m[3]??0),damageType:damageComponents[0].type,isRanged,rangeIncrementFt:isRanged?range:undefined,reachFt:reach?+reach.split('-').at(-1):t.includes('reach')?10:5,reload:reload?+reload.split('-').at(-1):0,traits:t,damageComponents,attackEffects});
    }else if(item.type==='action'||item.type==='feat'){
      abilities.push({name:item.name,action:x.actionType?.value??'passive',actions:x.actions?.value??null,traits:t,text:clean(x.description?.value),slug:x.slug??undefined});
    }else if(item.type==='spell')spells.push({name:item.name,rank:x.level?.value,location:x.location?.value});
    else if(item.type==='spellcastingEntry')notes.push('Manual spellcasting: '+item.name+' (DC '+(x.spelldc?.dc??'?')+', attack '+(x.spelldc?.value??'?')+').');
  }
  // Packs older than Monster Core leave out the slug that Foundry derives from the name when a Strike links to the ability.
  const linked=new Set(/^pathfinder-(?:monster|npc)-core/.test(pack)?[]:strikes.flatMap(w=>w.attackEffects));
  for(const ability of abilities){const derived=slugOf(ability.name);if(ability.slug===undefined&&linked.has(derived))ability.slug=derived;}
  if(abilities.some(x=>!['reactive-strike','attack-of-opportunity'].includes(x.slug)))notes.push('Special abilities are reference-only; manual adjudication required.');
  return {id:pack+':'+d._id,name:d.name,level,source:p.title||pack,license:p.license,remaster:!!p.remaster,rarity:s.traits?.rarity??'common',size:s.traits?.size?.value??'med',traits,intelligenceMod:finite(s.abilities?.int?.mod)?s.abilities.int.mod:undefined,hp,ac,speed,perception,saves,skills,senses,...creatureMechanicalFacts(d),...(includeRawRules?{rawRules:creatureRawRules(d)}:{}),weaknesses,resistances,immunities,strikes,abilities,spells,notes:[...new Set(notes)]};
}
const slugOf=name=>name.trim().toLowerCase().replace(/['’]/g,'').replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
function walk(dir){return fs.readdirSync(dir,{withFileTypes:true}).sort((a,b)=>a.name.localeCompare(b.name)).flatMap(e=>{const p=path.join(dir,e.name);return e.isDirectory()?walk(p):e.name.endsWith('.json')&&!e.name.startsWith('_')?[p]:[];});}
export function build(dir){
  const entries=[];
  for(const pack of packs){
    let count=0;
    for(const file of walk(path.join(dir,pack))){const c=convert(JSON.parse(fs.readFileSync(file,'utf8')),pack);if(c){entries.push(c);count++;}}
    if(!count)throw Error('Empty eligible pack: '+pack);
    console.log(pack+': '+count);
  }
  if(new Set(entries.map(c=>c.id)).size!==entries.length)throw Error('Duplicate creature IDs');
  return entries.sort((a,b)=>a.level-b.level||a.name.localeCompare(b.name)||a.id.localeCompare(b.id));
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  let temp;
  try{
    let dir=process.argv[2];
    if(dir==='--fetch'){
      temp=fs.mkdtempSync(path.join(os.tmpdir(),'wayfinder-bestiary-'));
      const git=(...args)=>execFileSync('git',args,{cwd:temp,stdio:'inherit'});
      git('init','-q');git('remote','add','origin','https://github.com/foundryvtt/pf2e.git');
      git('sparse-checkout','init','--cone');git('sparse-checkout','set',...packs.map(p=>'packs/pf2e/'+p));
      git('fetch','--depth=1','--filter=blob:none','origin',revision);git('checkout','--detach','FETCH_HEAD');
      dir=path.join(temp,'packs/pf2e');
    }
    if(!dir)throw Error('Supply packs/pf2e or --fetch');
    const entries=build(dir);
    // build-creature-facts.mjs keeps the four source-fact fields in their own files.
    fs.writeFileSync(new URL('../src/data/compendium/creatures.json',import.meta.url),JSON.stringify(entries.map(({attributes,alternateSpeeds,languages,sourceDefenses,...core})=>core)));
    console.log('Generated '+entries.length+' creatures');
  }finally{if(temp)fs.rmSync(temp,{recursive:true,force:true});}
}
