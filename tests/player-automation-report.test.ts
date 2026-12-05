import assert from 'node:assert/strict';
import {classify,summarize,type Row,type Evidence} from '../scripts/player-automation-summary';
assert.equal(classify(['import:automated']),'unverified');
assert.equal(classify(['manual-fallback']),'unverified');
assert.equal(classify(['structured-dedication']), 'unverified');
assert.equal(classify(['structured-dedication'],undefined,'partial'),'partial');
assert.equal(classify([],undefined,'engine'),'unverified');
const e:Evidence={kind:'feat',name:'Example',source:'Book',status:'engine',path:'code',marker:'handler',note:'review'};
assert.throws(()=>classify([],e));
assert.equal(classify([],{...e,test:'tests'}),'engine');
const base:Row={id:'a',kind:'feat',name:'a',source:'Book',category:'class',groups:['fighter','fighter','ranger'],signals:['manual-fallback','manual-fallback'],status:'unverified',verification:'unverified'};
const report=summarize([base,{...base,id:'b',kind:'archive',category:'class-features'},{...base,id:'c',status:'partial'}]);
assert.equal(report.byCategory.find(x=>x.group==='All playable')?.total,2);
assert.equal(report.archive.find(x=>x.group==='All archive roots')?.total,1);
assert.equal(report.byGroup.find(x=>x.group==='class/fighter')?.total,2);
assert.equal(report.signals['manual-fallback'],2);
for(const row of [...report.byCategory,...report.byGroup,...report.archive])assert.equal(Object.values(row.counts).reduce((a,b)=>a+b,0),row.total);
console.log('Player automation summary invariants passed');

import {summarizeMechanicalDependencies} from '../scripts/player-automation-summary';
const declared:Row={...base,id:'feat:a',review:{...e,test:'tests',mechanicalRequirements:{rules:['action.ready','action.ready','unknown.rule'],reviewed:false}}};
const priority=summarizeMechanicalDependencies([declared,{...base,id:'feat:b',kind:'feat',level:1}]);
assert.equal(priority.declaredSourceCount,1);
assert.equal(priority.sourceCount,2);
assert.equal(priority.dependencies.find(x=>x.id==='action.ready')?.affectedCount,1);
assert.equal(priority.dependencies.find(x=>x.id==='unknown.rule')?.stage,'unknown');
assert.deepEqual(priority.dependencies.find(x=>x.id==='action.ready')?.provisionalSources,['feat:a']);
assert.equal(declared.status,base.status);


import {exactPlayerSourceFingerprint,type ArchivedRoot} from '../scripts/player-automation-summary';
const exact:ArchivedRoot={id:'feats:a',pack:'feats',type:'feat',parentId:null,system:{rules:[{key:'FlatModifier',value:1}]}};
const compact={sourceId:'feats:a',n:'Example'};
const raw=new Map([[exact.id,exact]]);
const before=exactPlayerSourceFingerprint(compact,'feats',raw,'rev1');
const changed=structuredClone(exact) as ArchivedRoot;
changed.system={rules:[{key:'FlatModifier',value:2}]};
const after=exactPlayerSourceFingerprint(compact,'feats',new Map([[exact.id,changed]]),'rev1');
assert.notEqual(before.sourceDigest,after.sourceDigest,'Raw rule edit must directly invalidate a compact-identical item');
assert.equal(before.archiveSource?.id,'feats:a');
assert.notEqual(before.archiveSource?.digest,after.archiveSource?.digest);
assert.equal(before.sourceDigest,exactPlayerSourceFingerprint(compact,'feats',raw,'rev2').sourceDigest,
 'An unrelated archive revision alone is not a direct source edit');
assert.equal(exactPlayerSourceFingerprint({n:'Example'} as {sourceId?:string},'feats',raw,'rev1').archiveSource,undefined);
assert.throws(()=>exactPlayerSourceFingerprint({sourceId:'feats:missing'},'feats',raw,'rev1'),/Invalid exact player source/);
assert.throws(()=>exactPlayerSourceFingerprint(compact,'spells',raw,'rev1'),/Invalid exact player source/);
assert.throws(()=>exactPlayerSourceFingerprint(compact,'feats',new Map([[exact.id,{...exact,parentId:'other'}]]),'rev1'),/Invalid exact player source/);
