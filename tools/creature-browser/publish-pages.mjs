// Assemble a read-only Pages companion after the game build, outside the PWA precache.
import {readFile,writeFile,mkdir,copyFile,access} from 'node:fs/promises';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {loadCatalog,root} from './load-catalog.mjs';
const here=dirname(fileURLToPath(import.meta.url));
const dist=resolve(root,process.argv[2]??'dist'),out=join(dist,'creature-browser');
const catalog=await loadCatalog();
catalog.revision=process.env.GITHUB_SHA??execFileSync('git',['rev-parse','HEAD'],{cwd:root,encoding:'utf8'}).trim();
if(!catalog.published.length||!catalog.placements.length||!catalog.sessions.length)throw Error('Creature atlas is empty');
const images=[...new Set([...catalog.published,...catalog.placements].map(c=>c.art).filter(Boolean))];
if(!images.length)throw Error('Creature atlas has no repository artwork');
// The existing game build already copies src/assets into dist. Do not duplicate art.
for(const image of images)await access(join(dist,image));
await mkdir(out,{recursive:true});
const html=(await readFile(join(here,'index.html'),'utf8')).replace('<html lang="en">','<html lang="en" data-hosted="pages">');
await writeFile(join(out,'index.html'),html);
for(const file of ['browser.mjs','model.mjs'])await copyFile(join(here,file),join(out,file));
await writeFile(join(out,'catalog.json'),JSON.stringify(catalog));
console.log('Published creature atlas: '+catalog.published.length+' creatures, '+catalog.placements.length+' placements, '+catalog.sessions.length+' sessions, '+images.length+' art files; '+catalog.revision);
