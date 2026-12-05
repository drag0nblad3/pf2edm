import {readFileSync,writeFileSync} from 'node:fs';
const root=new URL('../',import.meta.url);
const read=(path)=>readFileSync(new URL(path,root),'utf8');
const rows=(pack)=>read('data/pf2e-source/'+pack+'-001.jsonl').trim().split('\n').map(JSON.parse);
const byId=(a,b)=>a.id.localeCompare(b.id);
const revision=JSON.parse(read('data/pf2e-source/manifest.json')).revision;
const ancestries=rows('ancestries').map(r=>({id:r.id,name:r.name,size:r.system.size,hp:r.system.hp,speed:r.system.speed,reach:r.system.reach,vision:r.system.vision,traits:r.system.traits?.value??[]})).sort(byId);
const classes=rows('classes').map(r=>({id:r.id,name:r.name,hp:r.system.hp,attacks:r.system.attacks,defenses:r.system.defenses,perception:r.system.perception,savingThrows:r.system.savingThrows,spellcasting:r.system.spellcasting})).sort(byId);
const output=JSON.stringify({revision,ancestries,classes},null,2)+'\n';
const path='src/data/compendium/character-source-facts.json';
if(process.argv.includes('--check')){
 if(read(path)!==output)throw Error('Character source facts are stale; regenerate with node scripts/build-character-source-facts.mjs');
}else writeFileSync(new URL(path,root),output);
console.log('Character source facts: '+ancestries.length+' ancestries, '+classes.length+' classes.');
