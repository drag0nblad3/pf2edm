// Offline, reviewed worn save projections from the manifest-hashed source archive.
import fs from 'node:fs';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const reviewed=[
  "equipment:85lwgBrZh0cB3PX4",
  "equipment:02q8s6sSicMkhs1l",
  "equipment:8mhSUxEvNuXDP8Ki",
  "equipment:rqJzQawe3CbXiWnG",
  "equipment:LWMlDUCdDGo1wJnF",
  "equipment:dtiYqfBG2BcLHX92",
  "equipment:9pUwExXYzndCJFYj",
  "equipment:Difes7udDkLfkzvb",
  "equipment:P9v4lpVpLlL7AGnw",
  "equipment:3cV1kzaP1ofw3xtU",
  "equipment:7LsU8hLtDwiC6Fsy",
  "equipment:Bax4gtWcjgmqzr1M",
  "equipment:StxHhiQ0FRWxJol6",
  "equipment:TsE8sWkRX3Btvgd5",
  "equipment:glAmMnHZEmlK7PB0",
  "equipment:KFWi1lxXJi46VDmz",
  "equipment:YafmTpwzMsKiAg5b",
  "equipment:uT8HoQ3BKI5La8Fu",
  "equipment:iljqRzp23l8BdqVv",
  "equipment:ksNUlyRHFUSK9xmz",
  "equipment:iYiA6CMR1N2E2Ny2",
  "equipment:cRmTTrgGzaACo7R3",
  "equipment:VaBeln7Uy8wHiQVW",
  "equipment:K1sodTXiNV4NumOS",
  "equipment:jroRwrcUuYg9m1YU",
  "equipment:kK0ClM2NkZYKVs2Z",
  "equipment:cw3onzGfq0Ori5Mn",
  "equipment:IGgK7NAdfyAPm8V0",
  "equipment:2APHVWkqnFvecrfx",
  "equipment:WrGXBxdGeLQlvE19",
  "equipment:YBKhjWqFuvgkArba",
  "equipment:DIBJnuEG85FYwqnM",
  "equipment:nZygpiYsx4AlQKle",
  "equipment:pVjtw5KSQF1YF4Jp",
  "equipment:SUnKoeqNBsGvUAGe"
];
const domain=["unholy","fear","emotion","mental","light","visual","detection","revelation","scrying","illusion","auditory","olfactory","inhaled","disease","poison"];
const contextualOptions=["forced-movement","inflicts:prone","item:magical","inflicts:dazzled","initial-disease-exposure"];
const saveSelectors=["saving-throw","fortitude","reflex","will"];
function positivePredicate(p){
 if(typeof p==='string')return contextualOptions.includes(p)||domain.includes(p.replace(/^item:trait:/,''));
 if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).length!==1)return false;
 return ['or','and'].some(key=>Array.isArray(p[key])&&p[key].length>0&&p[key].every(positivePredicate));
}
function projectSource(x){
 if(!reviewed.includes(x.id))return;
 if(x.type!=='equipment'||x.parentId||!x.system?.usage?.value?.startsWith('worn')||!['ORC','OGL'].includes(x.license))throw Error('Unverified worn save source: '+x.id);
 // The Foundry toggle is a manual stand-in, not an unconditional game option.
 // Use only the two printed outcome-specific DC clauses, never the toggle.
 if(x.id==='equipment:jroRwrcUuYg9m1YU'){
  const expected=[{"key":"RollOption","label":"PF2E.SpecificRule.Equipment.GoldenGreaves.ToggleLabel","option":"golden-greaves","toggleable":true},{"key":"FlatModifier","predicate":[{"or":["forced-movement","golden-greaves"]}],"selector":"fortitude-dc","type":"item","value":1},{"key":"FlatModifier","predicate":[{"or":["inflicts:prone","golden-greaves"]}],"selector":"reflex-dc","type":"item","value":1}];
  if(JSON.stringify(x.system.rules)!==JSON.stringify(expected)||!x.system.description?.value?.includes('Fortitude DC against forced movement effects')||!x.system.description?.value?.includes('Reflex DC against effects that would knock you'))throw Error('Changed reviewed movement defense: '+x.id);
  return {id:x.id,name:x.name,usage:x.system.usage.value,invested:x.system.traits.value.includes('invested'),publication:x.publication.title,file:x.file,saveModifiers:[{index:1,selectors:['fortitude-dc'],type:'item',value:1,predicate:['forced-movement']},{index:2,selectors:['reflex-dc'],type:'item',value:1,predicate:['inflicts:prone']}],unhandled:1};
 }
 // The pinned Everair rule omits its type and poison qualification; the
 // printed text explicitly supplies both. Never grant a bonus to all inhaled effects.
 if(["equipment:cw3onzGfq0Ori5Mn","equipment:DIBJnuEG85FYwqnM","equipment:nZygpiYsx4AlQKle","equipment:pVjtw5KSQF1YF4Jp"].includes(x.id)){
  const expected=[{"key":"FlatModifier","predicate":["inhaled"],"selector":"fortitude","value":1}];
  if(JSON.stringify(x.system.rules)!==JSON.stringify(expected)||!x.system.description?.value?.includes('+1 item bonus to Fortitude saving throws against inhaled poisons'))throw Error('Changed reviewed Everair mask source: '+x.id);
  return {id:x.id,name:x.name,usage:x.system.usage.value,invested:x.system.traits.value.includes('invested'),publication:x.publication.title,file:x.file,saveModifiers:[{index:0,selectors:['fortitude'],type:'item',value:1,predicate:['inhaled','item:trait:poison']}],unhandled:1};
 }
 // Explicit condition outcomes and actual source traits, not inferred effect tags.
 if(x.id==='equipment:SUnKoeqNBsGvUAGe'){
  const expected=[{"key":"FlatModifier","predicate":["mental",{"or":["inflicts:confused","inflicts:controlled","inflicts:frightened","inflicts:stupefied"]}],"selector":"saving-throw","slug":"metuaks-pendant-normal","type":"item","value":1},{"key":"FlatModifier","predicate":["mental","origin:trait:fiend",{"or":["inflicts:confused","inflicts:controlled","inflicts:frightened","inflicts:stupefied"]}],"selector":"saving-throw","slug":"metuaks-pendant-fiend","type":"item","value":2}];
  if(JSON.stringify(x.system.rules)!==JSON.stringify(expected)||!x.system.description?.value?.includes('This bonus increases to +2 if the source of the effect is a fiend.'))throw Error('Changed reviewed mental defense: '+x.id);
  return {id:x.id,name:x.name,usage:x.system.usage.value,invested:x.system.traits.value.includes('invested'),publication:x.publication.title,file:x.file,saveModifiers:[{"index":0,"selectors":["saving-throw"],"type":"item","value":1,"predicate":["mental",{"or":["inflicts:confused","inflicts:controlled","inflicts:frightened","inflicts:stupefied"]}]},{"index":1,"selectors":["saving-throw"],"type":"item","value":2,"predicate":["mental","origin:trait:fiend",{"or":["inflicts:confused","inflicts:controlled","inflicts:frightened","inflicts:stupefied"]}]}],unhandled:1};
 }
 // The helmet's printed defense covers unholy creatures and unholy effects.
 // Preserve the distinct source trait rather than treating it as an effect tag.
 if(x.id==='equipment:YBKhjWqFuvgkArba'){
  const expected=[{"key":"FlatModifier","predicate":["origin:trait:unholy"],"selector":["ac","saving-throw"],"type":"status","value":1}];
  if(JSON.stringify(x.system.rules)!==JSON.stringify(expected)||!x.system.description?.value?.includes('+1 status bonus to AC and saves against unholy creatures and effects'))throw Error('Changed reviewed unholy defense: '+x.id);
  return {id:x.id,name:x.name,usage:x.system.usage.value,invested:x.system.traits.value.includes('invested'),publication:x.publication.title,file:x.file,saveModifiers:[{index:0,selectors:['saving-throw'],type:'status',value:1,predicate:[{or:['origin:trait:unholy','item:trait:unholy']}]}],unhandled:1};
 }
 // The printed mask works only on initial airborne disease exposure.
 // The archived FlatModifier omits both the airborne and initial restrictions.
 if(x.id==='equipment:IGgK7NAdfyAPm8V0'){
  const expected=[{"key":"FlatModifier","label":"Basic Face Mask (Airborne Disease)","predicate":["disease"],"selector":["fortitude","will","reflex"],"type":"item","value":1}];
  if(JSON.stringify(x.system.rules)!==JSON.stringify(expected)||!x.system.description?.value?.includes('initial saves to avoid contracting airborne diseases'))throw Error('Changed reviewed face mask source: '+x.id);
  return {id:x.id,name:x.name,usage:x.system.usage.value,invested:x.system.traits.value.includes('invested'),publication:x.publication.title,file:x.file,saveModifiers:[{index:0,selectors:['fortitude','will','reflex'],type:'item',value:1,predicate:["item:trait:disease","item:trait:inhaled","initial-disease-exposure"]}],unhandled:1};
 }
 const rule=x.system.rules?.[0],selectors=Array.isArray(rule?.selector)?rule.selector:[rule?.selector];
 const predicate=rule?.predicate??[];
 if(rule?.key!=='FlatModifier'||!['item','status','circumstance'].includes(rule.type)||!Number.isSafeInteger(rule.value)||!rule.value||rule.ignored===true||
    Object.keys(rule).some(k=>!['key','selector','type','value','predicate','ignored','slug','label'].includes(k))||
    selectors.some(s=>![...saveSelectors,'ac','perception','will-dc'].includes(s))||
    !Array.isArray(predicate)||!predicate.every(positivePredicate))throw Error('Changed worn save rule: '+x.id);
 const selected=selectors.filter(s=>saveSelectors.includes(s));
 if(!selected.length)throw Error('Missing save selector: '+x.id);
 const modifiers=[{index:0,selectors:selected,type:rule.type,value:rule.value,predicate}];
 if(x.id==='equipment:P9v4lpVpLlL7AGnw'){
  if(!/bonus increases to \+3 if the effect has the fear trait/i.test(x.system.description?.value??''))throw Error('Review changed amulet prose');
  modifiers.push({index:0,variant:'fear',selectors:['will'],type:'item',value:3,predicate:['item:trait:fear']});
 }
 return {id:x.id,name:x.name,usage:x.system.usage.value,invested:x.system.traits.value.includes('invested'),publication:x.publication.title,file:x.file,saveModifiers:modifiers,unhandled:Math.max(1,x.system.rules.length-1)};
}
function finish(revision,records){
 records.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 if(records.length!==reviewed.length||new Set(records.map(x=>x.id)).size!==records.length)throw Error('Missing or duplicate reviewed worn save sources');
 return {schemaVersion:1,revision,records};
}
export function projectWornSaveRules(root){
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
 if(manifest.upstream!=='foundryvtt/pf2e'||!/^[0-9a-f]{40}$/.test(manifest.revision))throw Error('Invalid source archive');
 const pack=manifest.packs.find(p=>p.pack==='equipment');
 if(!pack)throw Error('Missing equipment archive');
 const records=[];
 for(const f of pack.source.files){
  const bytes=fs.readFileSync(path.join(root,f.file));
  if(createHash('sha256').update(bytes).digest('hex')!==f.sha256)throw Error('Archive hash mismatch: '+f.file);
  for(const line of bytes.toString('utf8').trim().split('\n')){
   const item=projectSource(JSON.parse(line));
   if(item)records.push(item);
  }
 }
 return finish(manifest.revision,records);
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const json=JSON.stringify(projectWornSaveRules('data/pf2e-source'),null,2)+'\n';
 const output='src/data/compendium/runtime-worn-save-rules.json';
 if(process.argv.includes('--check')){
  if(fs.readFileSync(output,'utf8')!==json)throw Error('Stale worn save catalog');
 }else fs.writeFileSync(output,json);
 console.log('Reviewed worn saving throw source catalog verified');
}
