import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
test('display importer carries stable source IDs and reports colliding printings',()=>{
 const root=fs.mkdtempSync(path.join(os.tmpdir(),'compact-source-id-'));
 try{
  const packs=path.join(root,'packs'),out=path.join(root,'out'),report=path.join(root,'collisions.json');
  const put=(pack,file,doc)=>{const dir=path.join(packs,pack);fs.mkdirSync(dir,{recursive:true});fs.writeFileSync(path.join(dir,file+'.json'),JSON.stringify(doc));};
  const pub={title:'Test',license:'ORC',remaster:true};
  const feat=(id,remaster)=>({_id:id,name:'Same Name',type:'feat',system:{category:'class',level:{value:1},traits:{value:[]},publication:{...pub,remaster},description:{value:'Test'}}});
  put('feats','a',feat('legacy',false));put('feats','b',feat('modern',true));
  put('spells','a',{_id:'spell',name:'Spell',type:'spell',system:{level:{value:1},traits:{value:[]},publication:pub}});
  put('familiar-abilities','a',{_id:'fam',name:'Familiar',type:'action',system:{traits:{value:[]},publication:pub}});
  put('actions','a',{_id:'act',name:'Tactic',type:'action',system:{traits:{value:['commander','tactic']},publication:pub}});
  put('equipment','a',{_id:'staff',name:'Staff',type:'weapon',system:{traits:{value:['staff']},description:{value:'<li><strong>1st</strong> @UUID[Compendium.pf2e.spells-srd.Item.Spell]</li>'},publication:pub}});
  execFileSync(process.execPath,[fileURLToPath(new URL('../scripts/build-pf2e-compendium.mjs',import.meta.url)),packs,'--output-dir',out,'--collision-report',report]);
  const read=(f)=>JSON.parse(fs.readFileSync(path.join(out,f+'.json'),'utf8'));
  assert.equal(read('feats')['same name'].sourceId,'feats:modern');
  assert.equal(read('spells').spell.sourceId,'spells:spell');
  assert.equal(read('familiar-abilities').familiar.sourceId,'familiar-abilities:fam');
  assert.equal(read('staves').staff.sourceId,'equipment:staff');
  assert.equal(read('tactics').tactic.sourceId,'actions:act');
  assert.deepEqual(JSON.parse(fs.readFileSync(report,'utf8')),[{dataset:'feats',name:'Same Name',selected:'feats:modern',omitted:'feats:legacy',reason:'remaster-preferred'}]);
 }finally{fs.rmSync(root,{recursive:true,force:true});}
});
