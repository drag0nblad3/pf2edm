import {test} from 'node:test';
import assert from 'node:assert/strict';
import {classifyText,statusOf} from '../scripts/integrability-scan.mjs';
import {buildCampaignCensus} from '../scripts/campaign-census.mjs';

const tier=(html,opts)=>{const f=classifyText(html,opts);return statusOf(f,!f.some(x=>x.code==='no-modeled-effect'));};

test('strong text marks published mechanics outside game state',()=>{
 assert.equal(tier('<p>You take command of the target, forcing it to obey your orders. The target follows your command.</p>'),'not-integrable');
 assert.equal(tier('<p>You magically spy on a creature of your choice.</p>'),'not-integrable');
 assert.equal(tier('<p>You and the targets travel to another plane.</p>'),'not-integrable');
 assert.equal(tier('<p>Ask the GM a question about a course of action.</p>'),'not-integrable');
 assert.equal(tier('<p>You see as if using your normal senses.</p>',{traits:['scrying']}),'not-integrable');
});

test('a GM clause in otherwise modeled content needs a ruling, not removal',()=>{
 assert.equal(tier('<p>The target takes 2d6 fire damage. The object lands in an adjacent square of the GM\'s choice.</p>'),'needs-ruling');
 assert.equal(tier('<p>You gain a +1 circumstance bonus to saving throws against fire effects.</p>'),'integrable');
});

test('weak signals only corroborate; structured mechanics skip the text heuristic',()=>{
 assert.equal(tier('<p>You create enough food to feed six Medium creatures for a day. It is bland but nourishing.</p>',{type:'spell'}),'suspect');
 assert.equal(tier('<p>You can ask questions of animals and they communicate simple ideas telepathically.</p>',{type:'spell'}),'likely-not-integrable');
 assert.equal(tier('<p>A favored bow of hunters everywhere.</p>',{type:'weapon',structured:true}),'integrable');
});

test('census blocks automation of strongly marked sources and records the mark',()=>{
 const pc={id:'pc',name:'Hero',level:1,feats:[{name:'Odd Feat',publishedFeatSourceId:'feats:odd'}],spellcasters:[{spells:[{name:'Spy',rank:1,publishedSpellSourceId:'spells:spy'}]}]};
 const integrability={rows:[{id:'feats:odd',status:'needs-ruling',flags:[{code:'gm-adjudication',confidence:'not-integrable'}]},{id:'spells:spy',status:'suspect',codes:['remote-sensing']}]};
 const census=buildCampaignCensus({sessions:[{sessionNumber:1,nodes:{}}],parties:[{session:1,level:1,characters:[pc]}],playerReport:{rows:[],sourceCommit:'rev',archiveRevision:'archive'},enemyAudit:{roots:[],placements:[],findings:[]},revision:'rev',integrability});
 const feat=census.entries.find(e=>e.sourceId==='feats:odd'),spell=census.entries.find(e=>e.sourceId==='spells:spy');
 assert.ok(feat.blockers.includes('integrability:needs-ruling'));
 assert.deepEqual(feat.integrability,{status:'needs-ruling',codes:['gm-adjudication']});
 assert.ok(!spell.blockers.some(b=>b.startsWith('integrability:')),'suspect is recorded, not blocking');
 assert.deepEqual(census.integrabilityCounts,{'needs-ruling':1,suspect:1});
});


test('confirmed DNI is an exclusion disposition, not an implementation task',async()=>{
 const {buildWorklist}=await import('../scripts/worklist.mjs');
 const pc={id:'pc',name:'Hero',level:1,feats:[{name:'Odd Feat',publishedFeatSourceId:'feats:odd'}],spellcasters:[{spells:[{name:'Other Spell',rank:1,publishedSpellSourceId:'spells:other'}]}]};
 const contentDni={entries:[{id:'feats:odd',name:'Odd Feat',status:'DNI',reason:'open-ended-information'}]};
 const census=buildCampaignCensus({sessions:[{sessionNumber:1,nodes:{}}],parties:[{session:1,level:1,characters:[pc]}],playerReport:{rows:[],sourceCommit:'rev',archiveRevision:'archive'},enemyAudit:{roots:[],placements:[],findings:[]},revision:'rev',contentDni});
 const feat=census.entries.find(e=>e.sourceId==='feats:odd');
 assert.equal(feat.suitability.status,'DNI');
 assert.deepEqual(feat.blockers,['integrability:DNI']);
 assert.equal(census.dniOccurrences.length,1);
 assert.ok(buildWorklist(census).items.every(i=>!i.samples.some(s=>s.includes('Odd Feat'))));
});


test('DNI registry is unique and preserves reasons and embedded identities',async()=>{
 const {readFileSync}=await import('node:fs');
 const catalog=JSON.parse(readFileSync(new URL('../src/data/compendium/content-dni.json',import.meta.url),'utf8'));
 assert.equal(new Set(catalog.entries.map(e=>e.id)).size,catalog.entries.length);
 for(const e of catalog.clauseExclusions){assert.equal(e.status,'DNI');assert.ok(e.clause&&e.note);if(e.id.includes('#'))assert.ok(e.id.startsWith(e.root+'#')&&e.ability);else assert.ok(!e.root&&!e.ability);assert.ok(!catalog.entries.some(row=>row.id===e.id));}
 for(const e of catalog.entries){assert.equal(e.status,'DNI');assert.ok(e.id&&e.name&&e.reason&&e.note);if(e.root)assert.ok(e.id.startsWith(e.root+'#')&&e.ability);}
 const rareAllowed=catalog.rareAllowed??[];
 assert.equal(new Set(rareAllowed.map(e=>e.id)).size,rareAllowed.length);
 for(const e of rareAllowed){assert.ok(e.id&&e.name&&e.note);assert.ok(!catalog.entries.some(row=>row.id===e.id));}
});
