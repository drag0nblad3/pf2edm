import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {translateProse} from '../scripts/primitive-prose-translation.mjs';
import {bindRankCandidates} from '../scripts/primitive-rank-binding.mjs';
const ctx={resolveRef:()=>({status:'missing'}),getDocument:()=>undefined};
const packet=(formula,type,category=null)=>({formula,type,category,kinds:['damage'],materials:[],applyMod:false});
function row(source){
 return {id:source.id,name:source.name,type:'spell',parentId:null,sourceFingerprint:createHash('sha256').update(JSON.stringify(source)).digest('hex'),prose:translateProse(source.system.description.value,ctx)};
}
const source={id:'spell:fixture',name:'Fixture',type:'spell',system:{level:{value:1},description:{value:'<p><strong>Heightened (+1)</strong> The damage increases by 1d6 and the persistent damage by 1d4.</p>'},damage:{initial:packet('2d6','fire'),ongoing:packet('1d4','fire','persistent')},heightening:{type:'interval',interval:1,damage:{initial:'1d6',ongoing:'1d4'}}}};
test('independent packet IDs and exact rank materialization',()=>{
 const [c]=bindRankCandidates(row(source),source);
 assert.equal(c.status,'source-corroborated',JSON.stringify(c));assert.equal(c.executable,false);
 assert.deepEqual(c.ranks[2].packets.map(p=>[p.id,p.formula]),[['initial','4d6'],['ongoing','3d4']]);
 assert.equal(c.ranks.length,10);
 const bad=structuredClone(source);bad.system.damage.other=packet('1d6','cold');bad.system.heightening.damage.other='1d6';
 assert.equal(bindRankCandidates(row(bad),bad)[0].reason,'ambiguous-packet-increment');
 assert.deepEqual(bindRankCandidates(row(source),bad),[]);
 const mismatched=structuredClone(source);mismatched.system.heightening.interval=2;
 assert.equal(bindRankCandidates(row(mismatched),mismatched)[0].reason,'interval-source-mismatch');
});
test('fixed duration patch uses existing materializer and stops at replacement',()=>{
 const s=structuredClone(source);s.system.description.value='<p><strong>Heightened (3rd)</strong> The duration increases to 10 minutes.</p>';
 s.system.heightening={type:'fixed',levels:{'3':{duration:{value:'10 minutes'}},'5':{duration:{value:'1 hour'}}}};
 const [c]=bindRankCandidates(row(s),s);
 assert.equal(c.status,'source-corroborated',JSON.stringify(c));assert.deepEqual(c.ranks.map(r=>r.rank),[3,4]);
});
