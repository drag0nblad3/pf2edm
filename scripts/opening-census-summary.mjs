import {readFileSync} from 'node:fs';
const c=JSON.parse(readFileSync(process.argv[2],'utf8'));
console.log('<!-- opening-census-summary -->\n## Opening census (expanded, independent of baseline)\n');
console.log('Revision: '+c.revision+'; projection failures: '+c.partyProjectionFailures.length+'; scope complete: '+c.scopeComplete+'\n');
console.log('| Session | Automated | Partial | Manual | Total | Scene scoped pass | Scene blocked | Scene not probed |\n|---|---:|---:|---:|---:|---:|---:|---:|');
for(const [s,v] of Object.entries(c.bySession)){
 const scene=Object.values(c.openingSceneProbeSummary[s]??{});
 const count=k=>scene.reduce((n,r)=>n+(r[k]??0),0);
 console.log('| '+[s,v.automated,v.partial,v.manual,v.total,count('scoped-pass'),count('blocked'),count('not-probed')].join(' | ')+' |');
}
console.log('\n### Earliest exact-source worklist (top 20)\n');
for(const r of c.probeCoverage.worklist.slice(0,20))console.log('- '+r.names.join(' / ')+' — '+r.kind+'; sessions '+r.sessions.join(', ')+'; '+r.occurrences+' occurrences; '+r.blockers.slice(0,4).join(', '));
console.log('\n### First blocked scene probes\n');
for(const r of c.openingSceneProbes.filter(r=>r.status==='blocked').slice(0,25))console.log('- S'+r.session+' '+r.name+' ('+r.nodeId+'): '+r.issues.join('; '));
console.log('\nThis is scoped execution evidence, not certification of scene settlement, loot, clock or full campaign traversal.');
