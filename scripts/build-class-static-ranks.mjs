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
const output=JSON.stringify(compile(read('classes-001.jsonl'),read('class-features-001.jsonl'),'7d3884d3ef447afbb4434ec4d0802cceaa615ac7'),null,2)+'\n';
const target=new URL('../src/data/compendium/class-static-ranks.json',import.meta.url);
if(process.argv.includes('--check')){if(readFileSync(target,'utf8')!==output)throw new Error('Class static rank data is stale');}else writeFileSync(target,output);
