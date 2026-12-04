// Independent raw-rule oracle for reviewed derived runtime cohort.
// Fixture-only ownership: no production acquisition or RAW eligibility claim.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {loadArchive} from '../scripts/foundry-content-automation.mjs';
import {bindReviewedDerivedRoots} from '../src/lib/rules/core/reviewedDerivedRoots';
import {projectOwnedDerived} from '../src/lib/rules/core/ownedDerivedAlterations';
const {derivedPolicy:p,composition:c}=JSON.parse(readFileSync(process.argv[2],'utf8'));
const dir=new URL('../data/pf2e-source/',import.meta.url),archive=loadArchive(fileURLToPath(dir));
const pack=archive.manifest.packs.find(p=>p.pack==='feats');
const raw=new Map(pack.source.files.flatMap(f=>readFileSync(new URL(f.file,dir),'utf8').trim().split('\n').map(JSON.parse)).map(r=>[r.id,r]));
const canon=x=>Array.isArray(x)?x.map(canon):x!==null&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,canon(x[k])])):x;
const hash=x=>createHash('sha256').update(JSON.stringify(canon(x))).digest('hex');
const slots=new Map([['system.attributes.dying.recoveryDC','dying:recovery-base'],['system.attributes.dying.max','dying:max'],['system.perception.rank','rank:perception'],...['fortitude','reflex','will'].map(k=>['system.saves.'+k+'.rank','rank:'+k]),...['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'].map(k=>['system.skills.'+k+'.rank','rank:'+k])]);
const expectedIds=c.records.filter(r=>r.status==='complete-operation-shape-candidate'&&r.baselineStatus==='blocked').map(r=>r.id).sort();
assert.equal(p.revision,archive.manifest.revision);assert.deepEqual(p.candidateIds,expectedIds);
for(const family of [p.isolated,p.rankFloors])assert.deepEqual(family.records.map(r=>r.id).sort(),expectedIds);
const seen=new Set();let cases=0,choiceCases=0,negative=0;
for(const [family,status] of [[p.isolated,'isolated-derived-shadow-draft'],[p.rankFloors,'rank-floor-composition-shadow-draft']]){
 for(const d of family.records.filter(r=>r.status===status)){
  seen.add(d.id);const r=raw.get(d.id);assert.ok(r);
  assert.equal(d.fingerprint,hash([archive.docs.get(d.id),archive.documentFingerprints.get(d.id),null,null]));
  assert.deepEqual(d.inventory,r.system.rules.map((q,i)=>({id:d.id+'/rule:'+i,rawFingerprint:hash(q)})));
  const active=r.system.rules.map((q,i)=>({q,id:d.id+'/rule:'+i})).filter(x=>x.q.ignored!==true);
  const mutations=active.filter(x=>x.q.key==='ActiveEffectLike'),providers=active.filter(x=>x.q.key==='ChoiceSet');
  assert.equal(mutations.length+providers.length,active.length);
  let selections=[[]];for(const {q,id} of providers)selections=selections.flatMap(s=>q.choices.map(v=>[...s,{occurrenceId:id,value:typeof v==='string'?v:v.value}]));
  if(d.scenarios)assert.deepEqual(d.scenarios.map(s=>s.selection),selections);else assert.equal(providers.length,0);
  const owner='d-owner:'+d.id,instance='d-instance:'+d.id;
  const stamp={acquisition:{ownerId:owner,instanceId:instance,documentId:d.id,kind:'intrinsic',activation:'active'},revision:d.revision,fingerprint:d.fingerprint};
  const root={source:d.source,revision:d.revision,fingerprint:d.fingerprint,reviewId:'d-fixture',inventory:d.inventory,rows:d.rows.map(x=>({id:x.id,rawFingerprint:x.rawFingerprint,evidence:'Independent fixture only',...(x.disposition==='disabled'?{disposition:'disabled'}:x.choiceDraft?{disposition:'choice',flag:x.choiceDraft.flag,alternatives:x.choiceDraft.alternatives}:{disposition:'disjoint',binding:x.binding})}))};
  for(const selection of selections){
   const choices=selection.map(s=>({...s,ownerId:owner,acquisitionId:instance,documentId:d.id,rawFingerprint:d.inventory.find(x=>x.id===s.occurrenceId).rawFingerprint}));
   const bound=bindReviewedDerivedRoots(owner,[stamp],choices,[root]);assert.deepEqual(bound.issues,[],d.id);
   const oracle=mutations.map(({q,id})=>{
    let path=q.path;
    const choice=providers.find(x=>path==='{item|flags.system.rulesSelections.'+x.q.flag+'}'||path==='{item|flags.pf2e.rulesSelections.'+x.q.flag+'}');
    if(choice)path=selection.find(s=>s.occurrenceId===choice.id).value;
    const slot=slots.get(path);assert.ok(slot,id+' '+path);
    return {slot,mode:q.mode,operand:slot.startsWith('rank:')?q.value*2:q.value};
   });
   assert.deepEqual(bound.rows.map(x=>({slot:x.binding.slot,mode:x.binding.mode,operand:x.binding.slot.startsWith('rank:')?x.binding.value*2:x.binding.value})),oracle);
   const scope={context:{actorId:owner,targetIds:[],source:root.source,actionId:'d-derived',traits:{},options:[],facts:{}},selectors:[],knownOptions:[],completeTraits:[]};
   const involved=[...new Set(oracle.map(x=>x.slot))];
   const bases=involved.every(s=>s.startsWith('rank:'))?[0,2,4,6,8]:[involved[0]==='dying:max'?4:10];
   for(const base of bases){
    const values=Object.fromEntries(involved.map(s=>[s,base]));
    const expected={...values};
    for(const {slot,mode,operand:v} of oracle){
     const b=expected[slot];expected[slot]=({upgrade:()=>Math.max(b,v),downgrade:()=>Math.min(b,v),override:()=>v,add:()=>b+v,subtract:()=>b-v,multiply:()=>b*v})[mode]();
    }
    const snapshot={ownerId:owner,phase:'applyAEs',provenance:'fresh-native',values};
    const result=projectOwnedDerived(snapshot,scope,bound.rows);
    assert.deepEqual(result.issues,[],d.id);assert.deepEqual(result.values,expected);assert.equal(result.trace.length,oracle.length);
    assert.deepEqual(projectOwnedDerived(snapshot,scope,[...bound.rows].reverse()),result);cases++;
    // An inactive stamp must not contribute; a foreign scope must fail.
    const inactive=projectOwnedDerived(snapshot,scope,bound.rows.map(x=>({...x,stamp:{...x.stamp,acquisition:{...x.stamp.acquisition,activation:'inactive'}}})));
    assert.deepEqual(inactive.values,values);assert.deepEqual(inactive.trace,[]);assert.deepEqual(inactive.issues,[]);negative++;
    const wrong=projectOwnedDerived(snapshot,{...scope,context:{...scope.context,actorId:'foreign'}},bound.rows);
    assert.ok(wrong.issues.length);assert.deepEqual(wrong.values,values);negative++;
   }
   if(choices.length){
    const bad=choices.map((x,i)=>i===0?{...x,value:'not-an-approved-path'}:x);
    const result=bindReviewedDerivedRoots(owner,[stamp],bad,[root]);assert.ok(result.issues.length);assert.deepEqual(result.rows,[]);negative++;choiceCases++;
   }
  }
 }
}
assert.equal(seen.size,p.summary.uniqueShadowDraftRoots);
assert.deepEqual([p.summary.runtimeBound,p.summary.executable,p.summary.verified],[0,0,0]);
console.log(JSON.stringify({scope:'independent raw rule arithmetic and explicit fixture authority; not legal acquisition or live integration',uniqueRoots:seen.size,cases,choiceCases,negative}));
