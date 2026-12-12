import {readFileSync,writeFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
// Reviewed higher-level dragon maneuvers; never broaden the original level-6 census implicitly.
const dragonCohort=new Set([
  "pathfinder-monster-core-2:5upnh1nfYmbEjAGK|grab",
  "pathfinder-monster-core-2:wjcBIL5AuLGaYYXV|grab",
  "pathfinder-monster-core-2:wjcBIL5AuLGaYYXV|knockdown",
  "pathfinder-monster-core:CXoAvRxBt3bJ5IZQ|grab",
  "pathfinder-monster-core:CXoAvRxBt3bJ5IZQ|knockdown",
  "pathfinder-monster-core:hybmXlTxljL9L1dW|grab",
  "pathfinder-monster-core:hybmXlTxljL9L1dW|knockdown",
  "pathfinder-monster-core:KdUMMd6ol83JpP62|improved-grab",
  "pathfinder-monster-core:KdUMMd6ol83JpP62|knockdown"
]);
const dragonRoots=new Set([
  "pathfinder-monster-core-2:5upnh1nfYmbEjAGK",
  "pathfinder-monster-core-2:wjcBIL5AuLGaYYXV",
  "pathfinder-monster-core:CXoAvRxBt3bJ5IZQ",
  "pathfinder-monster-core:hybmXlTxljL9L1dW",
  "pathfinder-monster-core:KdUMMd6ol83JpP62"
]);
function collectManeuvers(rows){
 const result=[];
 for(const root of rows){
  if(root.type!=='npc'||root.license!=='ORC'||root.publication?.remaster!==true||!Number.isInteger(root.system?.details?.level?.value)||(root.system.details.level.value>6&&!dragonRoots.has(root.id))||!Number.isFinite(root.system?.skills?.athletics?.base))continue;
  for(const effect of ['grab','knockdown','improved-grab']){
   if(root.system.details.level.value>6&&!dragonCohort.has(root.id+'|'+effect))continue;
   const improved=effect==='improved-grab',name=improved?'Improved Grab':effect==='grab'?'Grab':'Knockdown',glossary=improved?'ImprovedGrab':name;
   const abilities=(root.items??[]).filter(i=>i.name===name||i.system?.slug===effect);
   if(abilities.length!==1)continue;
   const a=abilities[0],as=a.system;
   if(a.type!=='action'||a.name!==name||as.slug!==effect||as.actionType?.value!==(improved?'free':'action')||as.actions?.value!==(improved?null:1)||as.traits?.value?.length!==0||as.rules?.length!==0||as.description?.value!==`<p>@Localize[PF2E.NPC.Abilities.Glossary.${glossary}]</p>`)continue;
   const candidates=root.items.filter(i=>i.type==='melee'&&i.system?.attackEffects?.value?.includes(effect));
   // Multiple distinct Grab occurrences may own separate physical holds.
   // Do not admit a partial or ambiguous limb census, or a mixed rider.
   if(!candidates.length||candidates.length>1&&(effect!=='grab'||new Set(candidates.map(w=>w.name)).size!==candidates.length||new Set(candidates.map(w=>w.sourceId)).size!==candidates.length))continue;
   const start=result.length;
   for(const weapon of candidates){
   const s=weapon.system,parts=Object.values(s.damageRolls??{});
   // Exact mixed occurrence whose second effect is owned by the native affliction route.
   const mixed=root.id==='pathfinder-monster-core:Rr1u6WvZEdPw1s6v'&&weapon.sourceId==='oGR3hLNhUlAR66Kw'&&effect==='grab'&&a.id==='pathfinder-monster-core:Rr1u6WvZEdPw1s6v/item:rXhfsoFPa9y2NdHs'&&JSON.stringify(s.attackEffects.value)===JSON.stringify(['grab','reefclaw-venom']);
   if(s.range!==null&&s.range!==undefined||(!mixed&&s.attackEffects.value.length!==1)||s.attackEffects.custom||s.description?.value!==''||s.rules?.length!==0||!parts.length||parts.some(p=>p.category)||!Number.isInteger(s.bonus?.value)||!Array.isArray(s.traits?.value))continue;
   const m=/^(\d+)d(\d+)([+-]\d+)?$/i.exec(String(parts[0].damage).replace(/\s+/g,''));
   if(!m||!['bludgeoning','piercing','slashing'].includes(parts[0].damageType))continue;
   const traits=[...s.traits.value];
   // Existing native IWR supports whole-source magical/sanctification only for
   // a single packet. Ordinary extra damage is already resolved by Strike;
   // preserve its ordered exact formulas rather than discarding those packets.
   const context=traits.some(t=>['magical','holy','unholy'].includes(t));
   if((traits.includes('holy')&&traits.includes('unholy'))||(context&&parts.length!==1))continue;
   if(parts.slice(1).some(p=>!/^\d+d\d+(?:[+-]\d+)?$/i.test(String(p.damage).replace(/\s+/g,''))||!['acid','cold','electricity','fire','sonic','force','bludgeoning','piercing','slashing','spirit','void','vitality','poison','mental'].includes(p.damageType)))continue;
   if(traits.some(t=>!(/^(agile|finesse|unarmed|monk|nonlethal|forceful|sweep|backswing|backstabber|reach(?:-\d+)?|trip|shove|disarm|grapple|magical|holy|unholy)$/.test(t))))continue;
   const reach=traits.find(t=>/^reach-\d+$/.test(t));
   result.push({parentId:root.id,weaponId:weapon.sourceId,abilityId:a.id,effect,level:root.system.details.level.value,name:weapon.name,reachFt:reach?Number(reach.split('-').at(-1)):traits.includes('reach')?10:5,attackBonus:s.bonus.value,damageDice:Number(m[1]),damageDie:Number(m[2]),damageBonus:Number(m[3]??0),damageType:parts[0].damageType,formula:parts[0].damage,traits,packets:parts.map(p=>({formula:p.damage,type:p.damageType})),...(mixed?{attackEffects:s.attackEffects.value}:{})});
   }
   if(result.length-start!==candidates.length)result.splice(start);
  }
 }
 return result.sort((a,b)=>(a.parentId+'\0'+a.weaponId+'\0'+a.effect).localeCompare(b.parentId+'\0'+b.weaponId+'\0'+b.effect));
}
const paths=["pathfinder-monster-core-001.jsonl","pathfinder-monster-core-002.jsonl","pathfinder-monster-core-003.jsonl","pathfinder-monster-core-2-001.jsonl","pathfinder-monster-core-2-002.jsonl","pathfinder-monster-core-2-003.jsonl","pathfinder-npc-core-001.jsonl","pathfinder-npc-core-002.jsonl"];
const roots=paths.flatMap(path=>readFileSync(new URL('../data/pf2e-source/'+path,import.meta.url),'utf8').trim().split('\n').map(JSON.parse));
const records=collectManeuvers(roots);
const keys=new Set(records.map(r=>JSON.stringify([r.parentId,r.weaponId,r.effect])));
if(keys.size!==records.length||records.length<20)throw Error('Invalid published maneuver cohort');
const value=JSON.stringify({revision:'7d3884d3ef447afbb4434ec4d0802cceaa615ac7',records},null,2)+'\n';
const target=fileURLToPath(new URL('../src/data/compendium/runtime-monster-maneuvers.json',import.meta.url));
if(process.argv.includes('--check')){if(readFileSync(target,'utf8')!==value)throw Error('Published maneuver inventory differs from pinned source');}
else if(process.argv.includes('--write'))writeFileSync(target,value);
else throw Error('Specify --check or --write');
console.log('PUBLISHED_MANEUVER_COHORT '+JSON.stringify({sources:records.length,grab:records.filter(r=>r.effect==='grab').length,knockdown:records.filter(r=>r.effect==='knockdown').length}));
