import {readFileSync,writeFileSync} from 'node:fs';
function compile(classes,features,revision){
 const records=[];
 function predicate(p,option){
  if(typeof p==='string')return p.startsWith('class:')?p===option:undefined;
  if(!p||typeof p!=='object'||Array.isArray(p)||Object.keys(p).length!==1)return;
  const [key]=Object.keys(p),v=p[key];
  if(key==='not'){const value=predicate(v,option);return value===undefined?undefined:!value;}
  if(!['or','and','nor'].includes(key)||!Array.isArray(v))return;
  const values=v.map(x=>predicate(x,option));if(values.includes(undefined))return;
  return key==='and'?values.every(Boolean):key==='or'?values.some(Boolean):!values.some(Boolean);
 }
 for(const c of classes){
  const option='class:'+c.name.toLowerCase().replace(/\s+/g,'-');
  const add=(row,level,edge)=>{for(const [ruleIndex,rule] of (row.system.rules??[]).entries()){
   const match=/^system\.proficiencies\.(attacks|defenses)\.(simple|martial|advanced|unarmed|unarmored|light|medium|heavy)\.rank$/.exec(rule.path??'');
   if(rule.key!=='ActiveEffectLike'||rule.mode!=='upgrade'||!match||!Number.isInteger(rule.value)||rule.value<0||rule.value>4)continue;
   if((match[1]==='attacks')!==['simple','martial','advanced','unarmed'].includes(match[2]))continue;
   if(!Array.isArray(rule.predicate??[])||!(rule.predicate??[]).every(p=>predicate(p,option)===true))continue;
   records.push({classId:c.id,sourceId:row.id,level,edge,ruleIndex,selector:match[2],rank:rule.value*2});
  }};
  add(c,1,'class');
  for(const [edge,g] of Object.entries(c.system.items??{})){
   const targets=features.filter(f=>g.uuid==='Compendium.pf2e.classfeatures.Item.'+f.sourceId||g.uuid==='Compendium.pf2e.classfeatures.Item.'+f.name);
   if(targets.length===1&&Number.isInteger(g.level)&&g.level>=1&&g.level<=20)add(targets[0],g.level,edge);
  }
 }
 records.sort((a,b)=>a.classId.localeCompare(b.classId)||a.level-b.level||a.edge.localeCompare(b.edge)||a.ruleIndex-b.ruleIndex);
 return {revision,records};
}
const read=name=>readFileSync(new URL('../data/pf2e-source/'+name,import.meta.url),'utf8').trim().split('\n').map(JSON.parse);
const manifest=JSON.parse(readFileSync(new URL('../data/pf2e-source/manifest.json',import.meta.url),'utf8'));
const pack=name=>manifest.packs.find(p=>p.pack===name).source.files.flatMap(f=>read(f.file));
const dni=JSON.parse(readFileSync(new URL('../src/data/compendium/content-dni.json',import.meta.url),'utf8'));
const excluded=new Set(dni.entries.filter(e=>e.status==='DNI').map(e=>e.id));
const allowed=new Set(dni.rareAllowed.map(e=>e.id));
const features=pack('class-features');
const data=compile(pack('classes'),features,manifest.revision);

// Independent of system.rules. Many roots have only subfeatures and therefore
// never occur in the owned rule inventory. A row is a fact, never a grant.
const slots=new Set(['simple','martial','advanced','unarmed','unarmored','light','medium','heavy','fortitude','reflex','will','perception']);
const subfeatures=[],archetypeRanks=[];
const feats=pack('feats');
const eligible=doc=>!excluded.has(doc.id)&&(doc.system.traits?.rarity!=='rare'||allowed.has(doc.id));
function archetypeRank(doc,selector){
 // Only fixed master floors with fully understood prerequisites.
 const s=doc.system,requirements=s.prerequisites?.value;
 if(!doc.id.startsWith('feats:')||s.category!=='class'||s.actionType?.value!=='passive'||
    s.traits.value.join()!=='archetype'||!Number.isInteger(s.level?.value)||s.level.value<1||s.level.value>20||
    !Array.isArray(requirements)||requirements.length!==2||Object.keys(s.subfeatures.proficiencies).length!==1||
    !['fortitude','reflex','will','perception'].includes(selector))return;
 const [dedication,expert]=requirements.map(r=>r.value);
 const label=selector[0].toUpperCase()+selector.slice(1);
 if(typeof dedication!=='string'||!(expert==='expert in '+label||selector!=='perception'&&expert==='expert in '+label+' saves'))return;
 // Bookkeeping counters do not confer additional training.
 if(!s.rules.every(r=>r.key==='ActiveEffectLike'&&r.mode==='add'&&r.value===1&&
   /^flags\.system\.[a-z]+(?:DedicationCount|\.archetypeFeatCount)$/.test(r.path)&&
   Object.keys(r).every(k=>['key','mode','value','path'].includes(k))))return;
 const parents=[];
 for(const name of dedication.split(' or ')){
  const matches=feats.filter(f=>f.name===name&&!f.parentId&&f.system.traits?.value?.includes('dedication'));
  if(matches.length!==1||!eligible(matches[0]))return;
  parents.push({id:matches[0].id,name,level:matches[0].system.level.value});
 }
 archetypeRanks.push({id:doc.id,name:doc.name,level:s.level.value,selector,parents});
}
for(const doc of [...features,...feats]){
 if(doc.parentId||doc.type!=='feat'||!['ORC','OGL'].includes(doc.publication.license)||
    !eligible(doc))continue;
 for(const [selector,value] of Object.entries(doc.system.subfeatures?.proficiencies??{})){
  if(!slots.has(selector)||!value||value.attribute!=null||Object.keys(value).some(k=>k!=='attribute'&&k!=='rank')||
     !Number.isInteger(value.rank)||value.rank<1||value.rank>4)continue;
  if(value.rank===3)archetypeRank(doc,selector);
  subfeatures.push({sourceId:doc.id,selector,rank:value.rank*2});
 }
}
subfeatures.sort((a,b)=>a.sourceId.localeCompare(b.sourceId)||a.selector.localeCompare(b.selector));
archetypeRanks.sort((a,b)=>a.id.localeCompare(b.id));
const output=JSON.stringify({...data,subfeatures,archetypeRanks},null,2)+'\n';
const target=new URL('../src/data/compendium/class-static-ranks.json',import.meta.url);
if(process.argv.includes('--check')){if(readFileSync(target,'utf8')!==output)throw new Error('Class static rank data is stale');}else writeFileSync(target,output);
