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
const subfeatures=[];
for(const doc of [...features,...pack('feats')]){
 if(doc.parentId||doc.type!=='feat'||!['ORC','OGL'].includes(doc.publication.license)||
    excluded.has(doc.id)||doc.system.traits?.rarity==='rare'&&!allowed.has(doc.id))continue;
 for(const [selector,value] of Object.entries(doc.system.subfeatures?.proficiencies??{})){
  if(!slots.has(selector)||!value||value.attribute!=null||Object.keys(value).some(k=>k!=='attribute'&&k!=='rank')||
     !Number.isInteger(value.rank)||value.rank<1||value.rank>4)continue;
  subfeatures.push({sourceId:doc.id,selector,rank:value.rank*2});
 }
}
subfeatures.sort((a,b)=>a.sourceId.localeCompare(b.sourceId)||a.selector.localeCompare(b.selector));
const output=JSON.stringify({...data,subfeatures},null,2)+'\n';
const target=new URL('../src/data/compendium/class-static-ranks.json',import.meta.url);
if(process.argv.includes('--check')){if(readFileSync(target,'utf8')!==output)throw new Error('Class static rank data is stale');}else writeFileSync(target,output);
