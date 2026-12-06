import test from 'node:test';
import assert from 'node:assert/strict';
import {rankSourceDeclarations,sourceReferences,makeDependencyIndex} from '../scripts/primitive-source-declarations.mjs';
test('unsupported overlays and fixed rank source descriptions remain reviewable without merge',()=>{
 const r={type:'spell',system:{heightening:{type:'fixed',levels:{'4':{description:{value:'<p>Heightened effect.</p>'},damage:{a:{formula:'2d6'}}}}},overlays:{x:{overlayType:'override',system:{description:{value:'<p>Different mode.</p>'},'damage.a':3}},y:{overlayType:'unknown',system:{time:{value:'3'}}}}}};
 const s=rankSourceDeclarations(r);
 assert.equal(s.layers.length,3);
 assert.equal(s.layers[0].html,'<p>Heightened effect.</p>');
 assert.deepEqual(s.layers[1].unknownFields,['damage.a']);
 assert.ok(s.blockers.includes('rank-overlay-type-review'));
 assert.ok(s.requirements.includes('damage.combat-application'));
 assert.equal(s.layers[1].status,'unapplied-source-declaration');
 assert.equal(r.system.overlays.x.system['damage.a'],3);
});
test('dependency census keeps source-origin, inline, structured and ignored rules distinct',()=>{
 const r={id:'a',sourceIdReference:'root',system:{description:{value:'<p>@UUID[e] and @UUID[missing]</p>'},rules:[{key:'GrantItem',uuid:'e'},{ignored:true,uuid:'e'}],overlays:{x:{system:{description:{value:'@UUID[e]'}}}}}};
 const refs=sourceReferences(r,x=>x==='missing'?{status:'blocked',reason:'target-not-in-snapshot'}:{status:'exact-source',targetId:x});
 assert.equal(refs.length,6);assert.equal(refs.filter(x=>x.disabled).length,1);
 const idx=makeDependencyIndex();idx.add({id:'a',reviewKey:'g'},refs,true);
 const result=idx.finish(new Set(['e']));
 assert.equal(result.summary.statuses['disabled-source-reference'],1);
 assert.equal(result.summary.targetsOutsideSelected,1);
 const e=result.targets.find(x=>x.targetId==='e');
 assert.equal(e.occurrences,3);assert.equal(e.exactSources,1);assert.equal(e.lowGroups,1);
});
