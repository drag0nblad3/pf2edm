import {deriveLinkedModifier,linkedModifierIndex} from './primitive-linked-modifier-family.mjs';
import {deriveSaveRider} from './primitive-save-rider-family.mjs';
import {deriveRadialAttack} from './primitive-radial-attack-source-family.mjs';
// Whole-source family translator for ordinary area damage plus optional
// critical-failure condition. No source IDs or names select a mechanic.
// The full description must match the supported grammar; unfamiliar prose
// remains a blocker, never an implicitly ignored rider.
const rec=v=>v!==null&&typeof v==='object'&&!Array.isArray(v);
const empty=v=>v===undefined||v===null||v===''||rec(v)&&Object.keys(v).length===0;
const dice=/^([1-9]\d{0,2})d(4|6|8|10|12)$/;
const types=new Set(['acid','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality']);
const stats={fortitude:'Fortitude',reflex:'Reflex',will:'Will'};
const noExtra=(v,keys)=>rec(v)&&Object.keys(v).every(k=>keys.includes(k));
const escape=s=>s.replace(/[.*+?^$(){}|[\]\\]/g,'\\$&');
const fail=reason=>({ok:false,reason});
// Narrow narrative forms: no free-text prefix stripping. Every word outside
// the captured mechanical sentence must match one of these bounded forms.
const flavor=[
 /^A gout of flame sprays from your mouth\.$/i,
 /^You raise a pair of towering waves and slam them into each other, crushing creatures caught between them\.$/i,
 /^You summon tiny, ordinary animals from the environment, such as insects, birds, or fish, to quickly lash out at nearby foes\.$/i,
 /^You conjure an immense wooden bow that launches a salvo of massive arrows at all nearby enemies\.$/i,
 /^You create a small dead tree in your space that falls over on anyone in its path, then immediately decomposes\.$/i,
 /^You fling a large glob of acid that immediately detonates, spraying nearby creatures\.$/i,
 /^You manifest echoes of all the spirits you've ever bonded with at once, in a spiraling cyclone of colorful forms\.$/i,
 /^A massive deluge of life energy causes the undead to fall apart\.$/i,
 /^You echo a jarring hymn that only creatures in the area can hear\.$/i
];
export function deriveAreaProgram(source){
 const s=source?.system??{}, a=s.area, h=s.heightening, save=s.defense?.save;
 if(source?.type!=='spell'||source.parentId!==null||!source.publication?.remaster)return fail('source:non-remaster-root');
 if(!a||!save?.basic)return fail('family:not-basic-area-save');
 if(!noExtra(a,['type','value'])||!['burst','cone','line','emanation'].includes(a.type)||!Number.isSafeInteger(a.value)||a.value<=0||!noExtra(save,['basic','statistic'])||!stats[save.statistic]||!noExtra(s.defense,['save']))return fail('target:unsupported-area-or-save');
 if(!Number.isSafeInteger(s.level?.value)||s.level.value<1||s.level.value>10||!['1','2','3'].includes(s.time?.value)||s.target?.value!==''||!empty(s.requirements?.value??s.requirements)||s.duration?.value!==''||s.duration?.sustained||!empty(s.cost?.value??s.cost)||!empty(s.overlays)||s.rules?.length||s.counteraction===true)return fail('action:unbound-cost-duration-or-requirement');
 const range=s.range?.value;
 if(a.type==='burst'?!/^[1-9]\d* feet$/.test(range):range!=='')return fail('target:unbound-range');
 const traits=s.traits?.value, traditions=s.traits?.traditions;
 if(!Array.isArray(traits)||!Array.isArray(traditions)||!traits.every(t=>typeof t==='string')||!traditions.every(t=>typeof t==='string')||traits.some(t=>['attack','linguistic','incapacitation','psychic','eidolon','necromancer','summon','death','nonlethal'].includes(t))||(!traits.includes('focus')&&!traditions.length))return fail('traits:unbound-special-policy');
 const entries=Object.entries(s.damage??{});
 // A basic save scales both the initial shared roll and fixed persistent
 // damage. The two packets have independent structured rank increments.
 if(entries.length===2){
  const immediate=entries.find(([,p])=>!p.category),persistent=entries.find(([,p])=>p.category==='persistent');
  if(!immediate||!persistent)return fail('damage:unsupported-mixed-packets');
  const [id,p]=immediate,[pid,q]=persistent;
  if(![p,q].every(v=>noExtra(v,['applyMod','category','formula','kinds','materials','type'])&&!v.applyMod&&!v.materials?.length&&v.kinds?.length===1&&v.kinds[0]==='damage')||!dice.test(p.formula)||!types.has(p.type)||q.type!=='bleed'||!/^[1-9]\d{0,2}$/.test(q.formula)||Number(q.formula)<2||!noExtra(h,['area','damage','interval','type'])||h.type!=='interval'||(h.area??0)!==0||!Number.isSafeInteger(h.interval)||h.interval<1||Object.keys(h.damage??{}).length!==2||!dice.test(h.damage[id]??'')||dice.exec(p.formula)[2]!==dice.exec(h.damage[id])[2]||!/^[1-9]\d{0,2}$/.test(h.damage[pid]??'')||traits.some(t=>!['concentrate','manipulate'].includes(t)))return fail('damage:unbound-fixed-persistent');
  const text=String(s.description?.value??'').trim();
  const pattern=new RegExp('^<p>You conjure a horrific cloud of tiny dancing bone shards that collapses like a torrent of rain upon those unfortunate enough to be nearby\\. Creatures in the area take '+escape(p.formula)+' '+escape(p.type)+' damage and '+escape(q.formula)+' persistent '+q.type+' damage \\(basic '+stats[save.statistic]+' save\\)\\.</p>\\s*<hr\\s*/?>\\s*<p><strong>Heightened \\(\\+'+h.interval+'\\)</strong> The '+escape(p.type)+' damage increases by '+escape(h.damage[id])+', and the persistent '+q.type+' damage increases by '+escape(h.damage[pid])+'\\.</p>$');
  if(!pattern.test(text))return fail('text:unbound-fixed-persistent');
  return {ok:true,review:{target:'area',persistentBasic:{packetId:pid}}};
 }
 if(entries.length!==1)return fail('damage:multiple-or-missing-packets');
 const [id,p]=entries[0];
 if(!noExtra(p,['applyMod','category','formula','kinds','materials','type'])||p.applyMod||p.category||p.materials?.length||p.kinds?.length!==1||p.kinds[0]!=='damage'||!types.has(p.type)||!dice.test(p.formula))return fail('damage:unsupported-packet');
 if(!noExtra(h,['area','damage','interval','type'])||h.type!=='interval'||(h.area??0)!==0||!Number.isSafeInteger(h.interval)||h.interval<1||Object.keys(h.damage??{}).length!==1||!dice.test(h.damage[id]??'')||dice.exec(p.formula)[2]!==dice.exec(h.damage[id])[2])return fail('rank:unbound-heightening');
 const text=String(s.description?.value??'').trim();
 const split=/^<p>([^<>]+(?:@UUID\[[^\]]+\][^<>]*)?)<\/p>\s*<hr\s*\/?>\s*<p><strong>Heightened \(\+(\d+)\)<\/strong>\s*([^<>]+)<\/p>$/.exec(text);
 if(!split||Number(split[2])!==h.interval)return fail('text:unbound-heightening-or-paragraph');
 const rankHeading=new RegExp('^(?:The (?:initial )?damage increases by|Increase the damage by) '+escape(h.damage[id])+'(?:, and the persistent damage on a critical failure increases by ([1-9]\\d*))?\\.?$','i').exec(split[3]);
 if(!rankHeading)return fail('text:unbound-heightening-or-paragraph');
 let body=split[1].trim();
 const first=body.match(/^[^.]+\./)?.[0];
 if(first&&flavor.some(re=>re.test(first)))body=body.slice(first.length).trim();
 const amount=escape(p.formula)+' '+escape(p.type)+' damage';
 const basic='(?:,? with a basic '+stats[save.statistic]+' sav(?:e|ing throw)| \\(basic '+stats[save.statistic]+' save\\))';
 const subject='(?:All creatures in the affected area|Any creature in the area|Each creature in the area|Creatures in the area)';
 const immediate=new RegExp('^(?:'+subject+' takes? '+amount+basic+'|You deal '+amount+' to creatures in the area'+basic+'|A bolt of lightning strikes outward from your hand, dealing '+amount+'|A roaring blast of fire detonates at a spot you designate, dealing '+amount+'|You create a shell of acid around yourself that immediately bursts outward, dealing '+amount+' to each creature in the area'+basic+'|The animals swarm around the creatures in the area, dealing each of them '+amount+basic+')(?:\\.|;)','i');
 const enemy=new RegExp('^(?:They deal|You deal) '+amount+' to (?:each enemy|all enemies) in the area'+basic+'\\.','i');
 const undead=new RegExp('^Each undead creature in the area takes '+amount+'\\.','i');
 const auditory=new RegExp('^The hymn deals '+amount+basic+'\\.','i');
 const enemyMatch=enemy.exec(body),undeadMatch=undead.exec(body),auditoryMatch=auditory.exec(body);
 const areaRecipients=enemyMatch?'enemy':undeadMatch?'undead':undefined;
 const match=enemyMatch||undeadMatch||auditoryMatch||immediate.exec(body);
 if(!match||p.type==='vitality'&&areaRecipients!=='undead'||areaRecipients==='undead'&&p.type!=='vitality'||traits.includes('auditory')!==!!auditoryMatch)return fail('text:unbound-damage-clause');
 body=body.slice(match[0].length).trim();
 const saveBranches={criticalFailure:[],failure:[],success:[],criticalSuccess:[]};
 let persistentRank;
 if(body){
  if(/^On a critical failure, the target is knocked @UUID\[Compendium\.pf2e\.conditionitems\.Item\.Prone\] from the force of the impact\.$/.test(body)){
   saveBranches.criticalFailure.push({primitive:'condition.apply',input:{recipient:'recipient',conditionId:'conditions:j91X7x0XSomq8d60',name:'Prone',value:null}});
  }else if(/^A creature that critically fails its save is knocked for a loop, making it @UUID\[Compendium\.pf2e\.conditionitems\.Item\.Dazzled\] until the end of its next turn\.$/.test(body)){
   saveBranches.criticalFailure.push({primitive:'condition.apply',input:{recipient:'recipient',conditionId:'conditions:TkIyaNPgTZFBCCuh',name:'Dazzled',value:null,duration:{boundary:'end',owner:'recipient',turn:'next'}}});
  }else if(/^Additionally, creatures that critically fail the save are knocked @UUID\[Compendium\.pf2e\.conditionitems\.Item\.Prone\]\.$/.test(body)){
   saveBranches.criticalFailure.push({primitive:'condition.apply',input:{recipient:'recipient',conditionId:'conditions:j91X7x0XSomq8d60',name:'Prone',value:null}});
  }else if(/^If a target critically fails the save, it's also @UUID\[Compendium\.pf2e\.conditionitems\.Item\.Deafened\] for 1 minute\.$/.test(body)){
   saveBranches.criticalFailure.push({primitive:'condition.apply',input:{recipient:'recipient',conditionId:'conditions:9PR9y0bi4JPKnHPR',name:'Deafened',value:null,duration:{value:10,unit:'round'}}});
  }else{
   // Bounded Foundry rank expression; never evaluate source JavaScript.
   const rider=/^on a critical failure, the creature also takes @Damage\[\((\d+)\+floor\(\(@item\.rank\s*-\s*(\d+)\)\/(\d+)\)\)\[persistent,([a-z]+)\]\] damage\.$/i.exec(body);
   if(!rider||!rankHeading[1]||Number(rankHeading[1])!==1||Number(rider[1])<1||Number(rider[2])!==s.level.value||Number(rider[3])!==h.interval||rider[4]!==p.type)return fail('text:unbound-rider');
   persistentRank={base:Number(rider[1]),interval:Number(rider[3]),increment:1,type:rider[4]};
  }
 }
 if(!!rankHeading[1]!==!!persistentRank)return fail('text:unbound-persistent-heightening');
 return {ok:true,review:{target:'area',...(areaRecipients?{areaRecipients}:{}),...(saveBranches.criticalFailure.length?{saveBranches}:{}),...(persistentRank?{persistentRank}:{})}};
}
export function discoverAreaPrograms(sources,dni,integrability,effects){
 const linked=effects?linkedModifierIndex(effects):undefined;
 const excluded=new Set(dni.entries.filter(x=>x.status==='DNI').map(x=>x.id));
 const strong=new Set(['not-integrable','needs-ruling','likely-not-integrable']);
 const blocked=new Map(integrability.rows.filter(x=>strong.has(x.status)).map(x=>[x.id,x.status]));
 return [...sources.values()].map(source=>{
  if(excluded.has(source.id))return {sourceId:source.id,name:source.name,status:'dni',blocker:'DNI'};
  if(blocked.has(source.id))return {sourceId:source.id,name:source.name,status:'blocked',blocker:'integrability:'+blocked.get(source.id)};
  const result=source.system?.area?deriveAreaProgram(source):source.system?.traits?.value?.includes('attack')?deriveRadialAttack(source):source.system?.defense?.save?deriveSaveRider(source):linked?deriveLinkedModifier(source,linked):deriveAreaProgram(source);
  return {sourceId:source.id,name:source.name,status:result.ok?'family-complete':'blocked',...(result.ok?{review:result.review}:{blocker:result.reason})};
 });
}
