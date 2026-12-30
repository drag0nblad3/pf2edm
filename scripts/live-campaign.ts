/** Tools for people and AIs writing live DM campaigns. See docs/LIVE_DM_CAMPAIGNS.md.
 *   bun scripts/live-campaign.ts check [id]
 *   bun scripts/live-campaign.ts maps [words]
 *   bun scripts/live-campaign.ts creatures <minLevel> <maxLevel> [words]
 *   bun scripts/live-campaign.ts items <maxLevel> [words]
 *   bun scripts/live-campaign.ts portraits */
import fs from 'node:fs';
import path from 'node:path';
import {registerBuiltInAdventurePaths} from '../src/data/campaigns/registerBuiltInAdventurePaths';
import {assemble,checkCampaign,mapLibrary} from '../src/lib/liveDm/campaign';
import {hasSupportedCombatAction,searchCreatures} from '../src/lib/bestiary';
import {equipmentUnitPrice,searchEquipment} from '../src/lib/equipmentCompendium';
import {lookupEnemySprite} from '../src/data/enemySpriteMap';
import {LIVE_CAMPAIGN_PORTRAITS} from '../src/lib/liveDm/portraitCatalog';

const root=path.join(import.meta.dirname,'../src/data/liveCampaigns'),[command,...rest]=process.argv.slice(2);
const read=(f:string)=>{try{return JSON.parse(fs.readFileSync(f,'utf8'));}catch(e){throw Error(path.relative(root,f)+': '+(e instanceof Error?e.message:e));}};
export function readCampaign(id:string){
  const dir=path.join(root,id),scenes=path.join(dir,'scenes');
  return assemble(read(path.join(dir,'campaign.json')),fs.readdirSync(scenes).filter(f=>f.endsWith('.json')).map(f=>{const s=read(path.join(scenes,f));if(s.id+'.json'!==f)throw Error(`${id}/scenes/${f}: the file name must match its id "${s.id}".`);return s;}));
}
if(import.meta.main){
  registerBuiltInAdventurePaths();
  const has=(text:string,words:string[])=>words.every(w=>text.toLowerCase().includes(w.toLowerCase()));
  if(command==='check'){
    let bad=0;
    for(const id of rest.length?rest:fs.readdirSync(root).filter(d=>fs.existsSync(path.join(root,d,'campaign.json')))){
      try{const {errors,warnings}=checkCampaign(readCampaign(id));bad+=errors.length;console.log(`${id}: ${errors.length?errors.length+' errors':'ready to play'}`);for(const e of errors)console.log('  ERROR '+e);for(const w of warnings)console.log('  note  '+w);}
      catch(e){bad++;console.log(id+': '+(e instanceof Error?e.message:e));}
    }
    process.exit(bad?1:0);
  }else if(command==='maps'){
    const seen=new Set<string>();
    for(const [id,e] of mapLibrary())if(!seen.has(e.backgroundMapUrl!)&&has([id,e.title,e.subtitle,e.description,e.backgroundMapUrl].join(' '),rest)){seen.add(e.backgroundMapUrl!);console.log(`${id} | ${e.title} | ${e.gridWidth}x${e.gridHeight} | room for ${Math.min(6,e.enemies.length)} foes | ${path.basename(e.backgroundMapUrl!)}`);}
  }else if(command==='creatures'){
    const [min,max,...words]=rest;
    for(const c of searchCreatures({minLevel:Number(min),maxLevel:Number(max)}))if(hasSupportedCombatAction(c)&&has([c.name,...c.traits].join(' '),words))console.log(`${c.id} | ${c.name} | level ${c.level} | ${c.traits.join(', ')} | ${lookupEnemySprite(c.id)?'own art':'stand-in art'}`);
  }else if(command==='items'){
    const [max,...words]=rest;
    for(const e of searchEquipment({maxLevel:Number(max)}))if(has([e.n,e.type,...e.t].join(' '),words))console.log(`${e.id} | ${e.n} | level ${e.l} | ${e.type} | ${Math.round((equipmentUnitPrice(e)??0)*100)/100} gp | ${e.ra}`);
  }else if(command==='portraits')console.log(Object.keys(LIVE_CAMPAIGN_PORTRAITS).join('\n'));
  else console.log('Use: check [id] | maps [words] | creatures <min> <max> [words] | items <max> [words] | portraits');
}
