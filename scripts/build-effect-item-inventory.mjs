// Pinned spell Effect items the generic mount can express in full from their
// rules: literal typed FlatModifiers on a known statistic, on a mappable
// duration. Rules only; prose is not checked, so this is no admission list.
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const root=new URL('../',import.meta.url);
const read=p=>readFileSync(new URL(p,root));
const manifest=JSON.parse(read('data/pf2e-source/manifest.json'));
const skills=['acrobatics','arcana','athletics','crafting','deception','diplomacy','intimidation','medicine','nature','occultism','performance','religion','society','stealth','survival','thievery'];
const selectors={'saving-throw':['fortitude','reflex','will'],fortitude:['fortitude'],reflex:['reflex'],will:['will'],ac:['ac'],perception:['perception'],initiative:['initiative'],'attack-roll':['attack'],'skill-check':skills,'land-speed':['land-speed'],'all-speeds':['all-speeds'],...Object.fromEntries(skills.map(s=>[s,[s]]))};
const perUnit={rounds:1,minutes:10,hours:600};
function duration(d){
 if(!d||d.sustained)return;
 if(d.unit==='unlimited')return {kind:'until-removed'};
 if(d.unit==='encounter')return {kind:'encounter'};
 const n=d.value*perUnit[d.unit];
 if(!Number.isSafeInteger(n)||n<1)return;
 if(d.expiry==='turn-start')return {kind:'origin-start-or-elapsed',rounds:n,seconds:n*6};
 if(d.expiry==='turn-end'&&n===1)return {kind:'next-turn-boundary',subject:'origin',boundary:'end'};
}
function modifier(rule){
 if(rule.key!=='FlatModifier'||Object.keys(rule).some(k=>!['key','selector','type','value'].includes(k)))return;
 if(!['status','circumstance','item'].includes(rule.type)||!Number.isSafeInteger(rule.value)||!rule.value)return;
 const list=[rule.selector].flat();
 if(!list.length||!list.every(s=>Object.hasOwn(selectors,s)))return;
 return {selectors:[...new Set(list.flatMap(s=>selectors[s]))],type:rule.type,value:rule.value};
}
const effects=[];
for(const pack of manifest.packs.filter(p=>p.pack==='spell-effects')){
 for(const shard of pack.source.files){
  const bytes=read('data/pf2e-source/'+shard.file);
  if(bytes.length!==shard.bytes||createHash('sha256').update(bytes).digest('hex')!==shard.sha256)throw Error('Archive fingerprint mismatch '+shard.file);
  for(const line of bytes.toString('utf8').trim().split('\n')){
   const d=JSON.parse(line);
   if(!['ORC','OGL'].includes(d.publication?.license)||!d.system?.rules?.length)continue;
   const time=duration(d.system.duration),members=d.system.rules.map(modifier);
   if(!time||members.some(m=>!m))continue;
   const spell=/Compendium\.pf2e\.spells-srd\.Item\.([^\]]+)\]/.exec(d.system.description?.value??'')?.[1];
   effects.push({id:d.id,name:d.name,...(spell?{spell}:{}),duration:time,members});
  }
 }
}
effects.sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0);
const output=JSON.stringify({effects})+'\n',target='src/data/compendium/effect-item-inventory.json';
if(process.argv.includes('--check')){
 if(read(target).toString('utf8')!==output)throw Error('Stale '+target);
}else writeFileSync(new URL(target,root),output);
console.log('effect items: '+effects.length);
