import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {gitBlob,loadLocalization,makeLocalizationIndex} from '../scripts/primitive-localization-source.mjs';
import {translateProse} from '../scripts/primitive-prose-translation.mjs';
const context={resolveRef:()=>({status:'blocked'}),getDocument:()=>null};
const key='PF2E.NPC.Abilities.Glossary.Example';
test('pinned file rejects revision and altered blob',()=>{
 assert.equal(gitBlob(Buffer.from('test\n')),'9daeafb9864cf43055ae93beb0afd6c7d144bfa4');
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'pf2e-loc-'));
 try{
  const file=path.join(dir,'en.json');fs.writeFileSync(file,'{}');
  assert.throws(()=>loadLocalization(file,'bad'),/revision/);
  assert.throws(()=>loadLocalization(file,'7d3884d3ef447afbb4434ec4d0802cceaa615ac7'),/blob mismatch/);
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
});
test('standalone macro gets source link and separately scoped clauses, unknown and inline fail closed',()=>{
 const source={revision:'rev',blob:'blob',path:'lang',entries:{[key]:'<p>The target takes 2 fire damage.</p><p>Untranslated.</p>'}};
 const idx=makeLocalizationIndex(source,context);
 const html='<p>Instance parameter.</p><p>@Localize['+key+']</p><p>@Localize[PF2E.NPC.Abilities.Glossary.Unknown]</p><p>Prefix @Localize['+key+']</p><p><strong>Failure</strong> @Localize['+key+']</p>';
 const result=idx.expand(translateProse(html,context));
 assert.equal(result.links.length,1);
 assert.equal(result.base[1].status,'structural');
 assert.equal(result.base[2].status,'unresolved');
 assert.equal(result.base[3].status,'unresolved');
 assert.equal(result.base[4].status,'unresolved');
 assert.equal(result.expanded[0].scope.sourceLayer,'localization');
 assert.equal(result.expanded[1].status,'unresolved');
 assert.equal(idx.finish().summary.macroOccurrences,1);
 assert.equal(idx.finish().rows[0].clauses[0].raw,'<p>The target takes 2 fire damage.</p>');
});
