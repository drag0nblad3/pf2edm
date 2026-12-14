// Offline projection from the committed complete source archive. Never fetches upstream.
import fs from 'node:fs';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const selectors=new Set(["acrobatics","arcana","athletics","crafting","deception","diplomacy","intimidation","medicine","nature","occultism","performance","religion","society","stealth","survival","thievery","perception"]);
const eligible=rule=>rule?.key==='FlatModifier'&&rule.type==='item'&&Number.isSafeInteger(rule.value)&&rule.value!==0&&rule.ignored!==true&&typeof rule.selector==='string'&&selectors.has(rule.selector)&&(!Object.hasOwn(rule,'predicate')||Array.isArray(rule.predicate)&&rule.predicate.length===0)&&Object.keys(rule).every(k=>['key','selector','type','value','predicate','ignored'].includes(k));
import {reviewed,scopedReviewed} from './runtime-worn-item-reviewed.mjs';
const sameRule=(actual,expected)=>actual&&Object.keys(actual).sort().join('|')===Object.keys(expected).sort().join('|')&&Object.keys(expected).every(key=>JSON.stringify(actual[key])===JSON.stringify(expected[key]));
export function projectWornItems(root){
 const manifest=JSON.parse(fs.readFileSync(path.join(root,'manifest.json'),'utf8'));
 if(manifest.upstream!=='foundryvtt/pf2e'||!/^[0-9a-f]{40}$/.test(manifest.revision))throw Error('Invalid source archive');
 const pack=manifest.packs.find(p=>p.pack==='equipment');
 if(!pack)throw Error('Missing equipment archive');
 const records=[],seenReviewed=new Set(),seenScoped=new Set();
 for(const f of pack.source.files){
   const bytes=fs.readFileSync(path.join(root,f.file));
   if(createHash('sha256').update(bytes).digest('hex')!==f.sha256)throw Error('Archive hash mismatch: '+f.file);
   for(const line of bytes.toString('utf8').trim().split('\n')){
     const x=JSON.parse(line);
     if(x.type!=='equipment'||x.parentId||!x.system?.usage?.value?.startsWith('worn')||!['ORC','OGL'].includes(x.license)||!Array.isArray(x.system.rules))continue;
     const expected=reviewed[x.id];
     if(expected){
       if(!sameRule(x.system.rules[0],expected)||seenReviewed.has(x.id))throw Error('Changed reviewed worn skill source: '+x.id);
       seenReviewed.add(x.id);
     }
     const scoped=scopedReviewed[x.id]??[];
     if(scoped.length){if(seenScoped.has(x.id)||scoped.some(p=>!sameRule(x.system.rules[p.index],p.source)||p.type!==undefined&&(p.source.type!==undefined||!p.descriptionEvidence||!x.system.description?.value?.includes(p.descriptionEvidence))))throw Error('Changed reviewed scoped worn skill source: '+x.id);seenScoped.add(x.id);}
     const covered=(rule,index)=>eligible(rule)||Boolean(expected&&index===0)||scoped.some(p=>p.index===index);
     const modifiers=x.system.rules.flatMap((rule,index)=>{
       if(!covered(rule,index))return [];
       const scope=scoped.find(p=>p.index===index);
       return (scope?.selectors??[rule.selector].flat()).map(selector=>{
         const actions=scope?.actionsBySelector?.[selector]??scope?.actions;
         if(!selectors.has(selector)||scope?.actionsBySelector&&!actions)throw Error('Invalid scoped selector: '+x.id);
         return {index,selector,value:rule.value,...(scope?{type:scope.type??rule.type,...(actions?{actions}:{}),...(scope.auditory?{auditory:true}:{}),...(scope.visual?{visual:true}:{}),...(scope.target?{target:scope.target}:{}),...(scope.targetTraitsAny?{targetTraitsAny:scope.targetTraitsAny}:{}),...(scope.itemTraits?{itemTraits:scope.itemTraits}:{}),...(scope.defense?{defense:true}:{}),...(scope.suppressSneakCover?{suppressSneakCover:true}:{})}:{})};
       });
     });
     if(modifiers.length)records.push({id:x.id,name:x.name,usage:x.system.usage.value,invested:x.system.traits.value.includes('invested'),publication:x.publication.title,file:x.file,modifiers,unhandled:x.system.rules.filter((rule,index)=>rule.ignored!==true&&(!covered(rule,index)||scoped.some(p=>p.index===index&&p.partial===true))).length});
   }
 }
 if(seenScoped.size!==Object.keys(scopedReviewed).length)throw Error('Missing reviewed scoped worn source');
 if(seenReviewed.size!==Object.keys(reviewed).length)throw Error('Missing reviewed worn skill source');
 records.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
 if(new Set(records.map(x=>x.id)).size!==records.length||!records.length)throw Error('Invalid equipment projection');
 return {schemaVersion:1,revision:manifest.revision,records};
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const data=projectWornItems('data/pf2e-source');
 const output='src/data/compendium/runtime-worn-item-rules.json';
 const json=JSON.stringify(data,null,2)+'\n';
 if(process.argv.includes('--check')){if(fs.readFileSync(output,'utf8')!==json)throw Error('Stale runtime worn item catalog');}
 else fs.writeFileSync(output,json);
 console.log(data.records.length+' worn item modifier sources');
}
