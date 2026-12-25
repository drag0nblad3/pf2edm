import {savePenaltySteps} from '../src/lib/rules/core/savePenaltySteps.mjs';
/** Programs of the spells whose compiled entry grants only timed defenses and
 * healing. The entry read the linked Foundry effect; this states the same grants
 * as primitive steps. A grant with a modifier in it stays on the timed effect
 * the spell carries itself (`compiledSpells.ts`), so each spell has one route. */
export function compiledBenefitRows(entries,sources,fingerprint,checkProgram){
 return entries.flatMap(entry=>{
  const effect=entry.actions?.[0]?.effects[0];
  if(effect?.type!=='spell.timed-benefit')return [];
  const {target,rangeFt,only,ranks}=effect.data,grants=ranks.flatMap(r=>r.grants);
  // The healing step refuses a target it cannot heal; nothing else limits a recipient here.
  // What the caster picks is settled by the timed effect.
  if(ranks.some(r=>r.choices)||grants.some(g=>g.kind!=='damage-defense'&&g.kind!=='fast-healing')||only&&!grants.some(g=>g.kind==='fast-healing'&&g.heals===only))return [];
  const s=sources.get(entry.sourceId),sys=s.system,traits=sys.traits.value,profiles={};
  for(const {rank,seconds,grants} of ranks){
   const duration={value:seconds/6,unit:'round'},defenses=grants.filter(g=>g.kind==='damage-defense').map(({kind:_,...defense})=>defense);
   const steps=[...grants.filter(g=>g.kind==='fast-healing').map(g=>({primitive:'effect.recurring-healing',input:{recipient:'recipient',amount:g.value,eligibility:g.heals,duration}})),
    ...(defenses.length?[{primitive:'effect.damage-defense',input:{recipient:'recipient',defenses,duration}}]:[])];
   checkProgram(steps,entry.sourceId,rank);profiles[String(rank)]=steps;
  }
  const followups=[...entry.unresolvedClauses.filter(c=>c.startsWith('Not played: ')).map(c=>c.slice(12)),...(traits.includes('morph')?['Conflicts with other morph effects are not checked.']:[])];
  return [{sourceId:s.id,sourceFingerprint:fingerprint(s),name:s.name,publication:s.publication.title,baseRank:sys.level.value,cost:entry.actions[0].costs[0].amount,rangeFt,cantrip:false,focus:traits.includes('focus'),traits,traditions:sys.traits.traditions,
   target:target==='self'?'self':'ally',targetText:sys.target.value,profiles,...(target==='self'?{rangeText:''}:sys.range.value==='touch'?{rangeText:'touch'}:{}),...(followups.length?{manualFollowups:followups}:{})}];
 });
}

const degrees=['criticalFailure','failure','success','criticalSuccess'];
/** How long a condition from a save lasts. One counted from the caster's turn is a number of rounds. */
function lifetime({durationRounds,expiresOn,expiresAt}){
 if(durationRounds===undefined)return {};
 if(expiresOn==='caster'&&expiresAt==='start')return {duration:{value:durationRounds,unit:'round'}};
 return durationRounds===1?{duration:{boundary:expiresAt,owner:expiresOn==='caster'?'origin':'recipient',turn:'next'}}:undefined;
}
/** What one degree of success does, after its damage. */
function riders({conditions,forcedMovement},conditionIds,penalties=[],escapes=[]){
 const apply=(c,extra={})=>{
  const time=lifetime(c),conditionId=conditionIds.get(c.name);
  if(!time||!conditionId)throw Error('No program for '+JSON.stringify(c));
  return {primitive:'condition.apply',input:{recipient:'recipient',conditionId,name:c.name,value:c.value??null,...time,...extra,...(escapes.includes(c.name)?{escapeDC:'spell-dc'}:{})}};
 };
 const leaves=conditions.map(c=>{
  const lead=c.expiresWhileCondition;
  if(!lead)return conditions.some(o=>o.expiresWhileCondition===c.name)?{...apply(c),result:'condition-grant'}:apply(c);
  return {...apply(c,{lifetimeBinding:{kind:'effective-condition',conditionId:conditionIds.get(lead),name:lead}}),using:'condition-grant'};
 });
 return [...leaves,...savePenaltySteps(penalties),...(forcedMovement?[{primitive:'movement.forced',input:{recipient:'recipient',...forcedMovement}}]:[])];
}
/** An area that grows every few ranks by the same number of feet. */
function grown(ranks){
 const [first]=ranks,at=ranks.find(r=>r.sizeFt!==first.sizeFt);
 if(!at)return {};
 const step={every:at.rank-first.rank,by:at.sizeFt-first.sizeFt};
 if(!ranks.every(r=>r.sizeFt===first.sizeFt+Math.floor((r.rank-first.rank)/step.every)*step.by))throw Error('Uneven area growth');
 return {areaHeightening:step};
}
/** Persistent damage as a degree deals it. Half of 1 is still 1. */
const lingering=packets=>packets?.length?{persistent:packets.map(({persistentMultiplier:times,...p})=>!times?p:/^\d+$/.test(p.formula)?{...p,formula:String(Math.max(1,Math.floor(Number(p.formula)*times)))}:{...p,persistentMultiplier:times})}:{};

/** Programs of the spells whose compiled entry is one save against a creature
 * or an area: who saves, then what each degree of success does to them. An
 * area that stays is placed first; its entry says who meets it afterwards. */
export function compiledSaveRows(entries,sources,conditions,fingerprint,checkProgram){
 const conditionIds=new Map([...conditions.values()].map(c=>[c.name,c.id]));
 // Each action of the entry is the spell cast with that many actions.
 const cast=(entry,action)=>{
  const effect=action.effects[0],stays=effect.type==='spell.area';
  const {save,basic,target,hostileOnly,groundedOnly,livingOnly,ranks,initial,rounds,sustained,difficult,concealment}=effect.data,s=sources.get(entry.sourceId),sys=s.system,traits=sys.traits.value,inArea=target.kind==='area',profiles={};
  const hurts=ranks.some(r=>r.damage.length),lasting=ranks.some(r=>degrees.some(d=>r.outcomes[d].persistent)),check={primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic:save,actor:'recipient',basic}};
  // One basic packet, or none, leaves only conditions to tell apart by degree.
  const conditionsOnly=!hurts&&!lasting,plain=!inArea&&basic&&!lasting&&ranks.every(r=>r.damage.length===1);
  for(const {rank,damage,outcomes,penalties,escapes} of ranks){
   const after=Object.fromEntries(degrees.map(d=>[d,riders(outcomes[d],conditionIds,stays&&!initial?undefined:penalties?.[d],escapes?.[d])])),steps=[];
   if(conditionsOnly||plain){
    steps.push(check,...degrees.filter(d=>after[d].length).map(d=>({primitive:'composition.branch',input:{on:'save-degree',when:{degree:d},then:after[d]}})));
    if(plain)steps.push({primitive:'damage.combat-application',using:'save-degree',input:{recipient:'recipient',...damage[0],multiplierBinding:'basic-save-degree'}});
   }else{
    const shared=inArea&&hurts,hit=({damageMultiplier:multiplier,persistent})=>!multiplier&&!persistent?[]:[shared
     ?{primitive:'damage.combat-application',using:'shared-amount',input:{recipient:'recipient',...(damage.length>1?{types:damage.map(p=>p.type)}:{type:damage[0].type}),multiplier,valueBinding:'prior-shared-roll',...lingering(persistent)}}
     :{primitive:'damage.combat-application',input:{recipient:'recipient',packets:multiplier?damage:[],multiplier:multiplier||1,rounding:'whole-roll',...lingering(persistent)}}];
    if(shared)steps.push({primitive:'check.roll',result:'shared-amount',input:{kind:'amount',actor:'origin',...(damage.length>1?{formulas:damage.map(p=>p.formula)}:{formula:damage[0].formula}),rollPolicy:'shared-action'}});
    steps.push(check,{primitive:'composition.branch',input:{on:'save-degree',branches:Object.fromEntries(degrees.map(d=>[d,[...hit(outcomes[d]),...after[d]]]))}});
   }
   if(stays){
    if(!initial)steps.length=0;
    steps.unshift({primitive:'effect.terrain-zone',input:{anchor:'cast-area',difficult:difficult===true,...(concealment?{concealment:true}:{}),contact:{entry:entry.sourceId,rank},duration:{...(sustained?{sustained:true}:{}),value:rounds,unit:'round'}}});
   }
   checkProgram(steps,entry.sourceId,rank);profiles[String(rank)]=steps;
  }
  const counts=ranks.filter(r=>r.targets).map(r=>[r.rank,r.targets]),raisedAt=counts[0]?.[0]>sys.level.value&&counts.every(([,n])=>n===counts[0][1])?{targetHeightening:{rank:counts[0][0],max:counts[0][1]}}:counts.length?{targetRanks:Object.fromEntries(ranks.map(r=>[String(r.rank),r.targets??1]))}:{};
  return {cost:action.costs[0].amount,rangeFt:target.rangeFt,...(entry.actions.length>1?{traits:[...new Set([...traits,...action.traits.action.map(t=>t.id)])]}:{}),target:inArea?'area':'enemy',targetText:inArea&&!sys.area?'':sys.target.value,profiles,...(sys.range.value==='touch'?{rangeText:'touch'}:{}),...(inArea?{area:{type:target.shape,value:entry.actions.length>1?ranks[0].sizeFt:sys.area.value},...(!stays?{}:{areaTerrain:true,...(!initial?{delayedAreaSaves:true}:conditionsOnly?{}:{areaTerrainDamage:true})}),...(conditionsOnly&&(!stays||initial)?{areaConditionOnly:true}:{}),...(hostileOnly?{areaRecipients:'enemies'}:{}),...(groundedOnly?{areaGroundedOnly:true}:{}),...(livingOnly?{areaSparesNonliving:true}:{}),...grown(ranks)}:raisedAt)};
 };
 return entries.flatMap(entry=>{
  if(!['spell.save','spell.area'].includes(entry.actions?.[0]?.effects[0]?.type))return [];
  const s=sources.get(entry.sourceId),sys=s.system,traits=sys.traits.value,cantrip=traits.includes('cantrip'),followups=entry.unresolvedClauses.filter(c=>c.startsWith('Not played: ')).map(c=>c.slice(12));
  const [first,...more]=entry.actions.map(action=>cast(entry,action)),{cost,rangeFt,target,targetText,...rest}=first;
  return [{sourceId:s.id,sourceFingerprint:fingerprint(s),name:s.name,publication:s.publication.title,baseRank:cantrip?0:sys.level.value,cost,rangeFt,cantrip,focus:traits.includes('focus'),traits,traditions:sys.traits.traditions,target,targetText,...rest,...(more.length?{traits,actionCasts:[first,...more]}:{}),...(followups.length?{manualFollowups:followups}:{})}];
 });
}
/** Programs of the spells that leave a cloud or ground behind and ask for no save. */
export function compiledGroundRows(entries,sources,fingerprint,checkProgram){
 return entries.flatMap(entry=>{
  const effect=entry.actions?.[0]?.effects[0];
  if(effect?.type!=='spell.ground')return [];
  const {target,rounds,difficult,concealment,damage,ranks}=effect.data,s=sources.get(entry.sourceId),sys=s.system,traits=sys.traits.value,profiles={};
  for(const {rank,formula} of ranks){
   const steps=[{primitive:'effect.terrain-zone',input:{anchor:'cast-area',difficult:difficult===true,...(concealment?{concealment:true}:{}),...(damage?{damage:{formula,...damage}}:{}),duration:{value:rounds,unit:'round'}}}];
   checkProgram(steps,entry.sourceId,rank);profiles[String(rank)]=steps;
  }
  const followups=entry.unresolvedClauses.filter(c=>c.startsWith('Not played: ')).map(c=>c.slice(12));
  return [{sourceId:s.id,sourceFingerprint:fingerprint(s),name:s.name,publication:s.publication.title,baseRank:sys.level.value,cost:entry.actions[0].costs[0].amount,rangeFt:target.rangeFt,cantrip:false,focus:traits.includes('focus'),traits,traditions:sys.traits.traditions,
   target:'area',targetText:sys.target.value,profiles,area:{type:target.shape,value:sys.area.value},areaTerrain:true,...(followups.length?{manualFollowups:followups}:{})}];
 });
}

/** Spells that counteract one effect imposing a condition from their list
 * (Clear Mind, Sound Body, Sure Footing), read whole from their own text. The
 * condition is the cast's choice. Anything else in the text refuses the spell. */
export function conditionCounteractRows(sources,excluded,fingerprint,checkProgram){
 const link=/@UUID\[Compendium\.pf2e\.conditionitems\.Item\.([A-Z][a-z]+)\](?:\{[^}]*\})?/g;
 const names=list=>list.replace(link,'$1').split(/,\s*(?:and |or )?|\s+(?:and|or)\s+/).filter(Boolean).map(n=>n[0].toUpperCase()+n.slice(1));
 const body=/^<p>[^.@]+\. Attempt to counteract an effect of your choice imposing one of these conditions on the target: ([^.]+(?:\.[^.\s][^.]*)*)\. If you (?:didn't|failed to) counteract the effect,? but you would have if its counteract rank were 2 lower, instead suppress the effect until the beginning of your next turn\. The effect's duration doesn't elapse while it's suppressed\.(?:<\/p>\s*<p>| )This spell can't counteract or suppress (?:curses, diseases, or conditions that are part of the target's normal state|conditions that are part of curses, diseases, or a natural state of the target)\.<\/p>$/;
 const raise=/^<p><strong>Heightened \((\d+)th\)<\/strong> (?:Add (.+) to the list of conditions\.|As 4th rank, plus add (.+?)\.?)<\/p>$/;
 return [...sources.values()].flatMap(s=>{
  const sys=s.system,html=sys?.description?.value??'';
  if(s.type!=='spell'||s.parentId!==null||excluded.has(s.id)||!html.includes('Attempt to counteract an effect of your choice imposing one of these conditions'))return [];
  const [text,more]=html.split(/\s*<hr \/>\s*/),base=body.exec(text??''),steps=(more??'').split(/(?<=<\/p>)\s*/).filter(Boolean).map(l=>raise.exec(l));
  if(!base||steps.some(x=>!x)||sys.target.value!=='1 willing creature'||sys.range.value!=='touch'||!/^[123]$/.test(String(sys.time.value))||sys.defense||sys.area||Object.keys(sys.damage??{}).length)throw Error('Unread condition counteract spell '+s.id);
  const first=names(base[1]),added=new Map(steps.map(x=>[Number(x[1]),names(x[2]??x[3])])),fourth=added.get(4)??[];
  const at=rank=>{const last=Math.max(0,...[...added.keys()].filter(r=>r<=rank));return [...new Set([...first,...(last>=4?fourth:[]),...(last>4?added.get(last):[])])];};
  const key=n=>n.toLowerCase(),profiles={},baseRank=sys.level.value;
  for(let rank=baseRank;rank<=10;rank++)profiles[String(rank)]={alternatives:Object.fromEntries(at(rank).map(n=>{
   const program=[{primitive:'effect.counteract-condition',input:{recipient:'recipient',condition:n,suppresses:true}}];
   checkProgram(program,s.id,rank);return [key(n),program];
  }))};
  return [{sourceId:s.id,sourceFingerprint:fingerprint(s),name:s.name,publication:s.publication.title,baseRank,cost:Number(sys.time.value),rangeFt:5,cantrip:false,focus:sys.traits.value.includes('focus'),traits:sys.traits.value,traditions:sys.traits.traditions,
   target:'ally',targetText:sys.target.value,rangeText:'touch',castChoice:{alternatives:at(10).map(n=>({key:key(n),sourceLabel:n}))},targetRanks:Object.fromEntries(Array.from({length:11-baseRank},(_,i)=>[String(baseRank+i),1])),profiles}];
 });
}

/** Spells whose Sustain repeats their attack with an echo of the caster's weapon
 * (Spiritual Armament). Its overlays are the weapon's damage types; the shared
 * variant compiler turns each into a program. */
export function sustainedAttackRows(sources,excluded,fingerprint,variantRow){
 const said=/^<p>[^.]+ echo of one weapon you're wielding or wearing and fling it\. Attempt a spell attack roll against the target's AC, dealing (\d+d\d+) damage on a hit \(or double damage on a critical hit\)\. The damage type is the same as the chosen weapon \(or any of its types for a versatile weapon\)\. The attack deals spirit damage instead if that would be more detrimental to the creature \(as determined by the GM\)\. This attack uses and contributes to your multiple attack penalty\. After the attack, the weapon returns to your side\. If you sanctify the spell, the attacks are sanctified as well\. Each time you Sustain the spell, you can repeat the attack against any creature within (\d+) feet\.<\/p>\s*<hr \/>\s*<p><strong>Heightened \(\+(\d+)\)<\/strong> The damage increases by (\d+d\d+)\.<\/p>$/;
 return [...sources.values()].flatMap(s=>{
  const sys=s.system,html=sys?.description?.value??'';
  if(s.type!=='spell'||s.parentId!==null||excluded.has(s.id)||!s.publication.remaster||!html.includes('Each time you Sustain the spell, you can repeat the attack'))return [];
  const m=said.exec(html),[[id,part]=[],...others]=Object.entries(sys.damage??{});
  if(!m||others.length||part.formula!==m[1]||sys.heightening?.damage?.[id]!==m[4]||sys.heightening.interval!==Number(m[3])||sys.range.value!==m[2]+' feet'||sys.duration?.value!=='1 minute'||sys.duration.sustained!==true)throw Error('Unread sustained attack spell '+s.id);
  const branch=multiplier=>({packets:[id],multiplier}),damageBranches={criticalFailure:null,failure:null,success:branch(1),criticalSuccess:branch(2)};
  const review={sourceId:s.id,sourceFingerprint:fingerprint(s),target:'enemy',check:{primitive:'check.roll',result:'attack-degree',input:{kind:'attack',statistic:'spell-attack',actor:'origin',rangeMode:'ranged'}},
   variants:Object.entries(sys.overlays).sort(([,a],[,b])=>a.sort-b.sort).map(([overlay,o])=>({key:o.system.damage[id].type,label:o.name,overlay,rangeMode:'ranged',damageBranches}))};
  return [{...variantRow(s,review,{cantrip:false,focus:sys.traits.value.includes('focus'),traits:sys.traits.value,cost:Number(sys.time.value),baseRank:sys.level.value,attack:true}),sustainRepeat:{rounds:10},weaponEcho:true}];
 });
}

/** Spells that tie their recipient to one other creature: Forbidding Ward's
 * bonus against an enemy and Spirit Link's shared Hit Points. */
export function linkedConditionRows(sources,excluded,fingerprint,checkProgram){
 const ward=/^<p>[^.]+\.\s*The target ally gains a \+(\d+) status bonus to Armor Class and saving throws against the target enemy's attacks, spells, and other effects\.<\/p>\s*<p>@UUID\[[^\]]+\]<\/p>\s*<hr \/>\s*<p><strong>Heightened \((\d+)th\)<\/strong> The status bonus increases to \+(\d+)\.<\/p>$/;
 const link=/^<p>[^.]+\. When you Cast this Spell and at the start of each of your turns, if the target is below maximum Hit Points, it regains (\d+) Hit Points \(or the difference between its current and maximum Hit Points, if that's lower\)\. You lose as many Hit Points as the target regained\.<\/p>\s*<p>This is a spiritual transfer, so no effects apply that would increase the Hit Points the target regains or decrease the Hit Points you lose\..*While the duration persists, you gain no benefit from regeneration or fast healing\. You can Dismiss this spell, and if you're ever at 0 Hit Points, <em>spirit link<\/em> ends automatically\.<\/p>\s*<hr \/>\s*<p><strong>Heightened \(\+1\)<\/strong> The number of Hit Points transferred each time increases by (\d+)\.<\/p>$/s;
 return [...sources.values()].flatMap(s=>{
  const sys=s.system,html=sys?.description?.value??'';
  if(s.type!=='spell'||s.parentId!==null||excluded.has(s.id)||!s.publication.remaster)return [];
  const w=ward.exec(html),l=link.exec(html);
  if(!w&&!l)return [];
  const cantrip=sys.traits.value.includes('cantrip'),baseRank=sys.level.value,range=/^(\d+) feet$/.exec(sys.range.value),rounds={'1 minute':10,'10 minutes':100}[sys.duration.value];
  if(!range||!rounds||sys.defense||sys.area||!/^[123]$/.test(String(sys.time.value))||w&&(!sys.duration.sustained||sys.target.value!=='1 ally and 1 enemy')||l&&(sys.duration.sustained||sys.target.value!=='1 willing creature'||Object.values(sys.damage)[0].formula!==l[1]||Object.values(sys.heightening.damage)[0]!==l[2]))throw Error('Unread linked spell '+s.id);
  const profiles={};
  for(let rank=baseRank;rank<=10;rank++){
   const program=[{primitive:'effect.linked-condition',input:{recipient:'recipient',kind:w?'foe-ward':'pain-link',value:w?Number(rank>=Number(w[2])?w[3]:w[1]):Number(l[1])+(rank-baseRank)*Number(l[2]),rounds,sustained:!!w}}];
   checkProgram(program,s.id,rank);profiles[String(rank)]=program;
  }
  return [{sourceId:s.id,sourceFingerprint:fingerprint(s),name:s.name,publication:s.publication.title,baseRank:cantrip?0:baseRank,cost:Number(sys.time.value),rangeFt:Number(range[1]),cantrip,focus:false,traits:sys.traits.value,traditions:sys.traits.traditions,
   target:'ally',targetText:sys.target.value,linkedCondition:true,...(w?{secondaryRecipient:'enemy'}:{}),profiles}];
 });
}

/** Calm: a Will save in an area that takes the fight out of creatures while its caster Sustains it. */
export function calmingAreaRows(sources,excluded,fingerprint,checkProgram){
 const said=/^<p>[^.]+; each creature must attempt a Will save\.<\/p>\s*<hr \/>\s*<p><strong>Critical Success<\/strong> The creature is unaffected\.<\/p>\s*<p><strong>Success<\/strong> Calming urges impose a -1 status penalty to the creature's attack rolls\.<\/p>\s*<p><strong>Failure<\/strong> Any emotion effects that would affect the creature are suppressed and the creature can't use hostile actions\. If the target is subject to hostility from any other creature, it ceases to be affected by <em>calm<\/em>\.<\/p>\s*<p><strong>Critical Failure<\/strong> As failure, but hostility doesn't end the effect\.<\/p>\s*<p>@UUID\[[^\]]+\]<\/p>$/;
 return [...sources.values()].flatMap(s=>{
  const sys=s.system,html=sys?.description?.value??'';
  if(s.type!=='spell'||s.parentId!==null||excluded.has(s.id)||!s.publication.remaster||!said.test(html))return [];
  const range=/^(\d+) feet$/.exec(sys.range.value);
  if(sys.area?.type!=='burst'||!range||sys.defense?.save?.statistic!=='will'||sys.defense.save.basic||sys.duration.value!=='1 minute'||!sys.duration.sustained||sys.target.value||sys.heightening)throw Error('Unread calming spell '+s.id);
  const apply=name=>[{primitive:'condition.apply',input:{recipient:'recipient',conditionId:'native:'+name.toLowerCase().replace(' ','-'),name,value:null,duration:{kind:'maximum',value:10,unit:'round'}}}],profiles={};
  for(let rank=sys.level.value;rank<=10;rank++){
   const program=[{primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic:'will',actor:'recipient',basic:false}},
    ...Object.entries({criticalFailure:'Deeply Calmed',failure:'Calmed',success:'Calming Urges'}).map(([degree,name])=>({primitive:'composition.branch',input:{on:'save-degree',when:{degree},then:apply(name)}}))];
   checkProgram(program,s.id,rank);profiles[String(rank)]=program;
  }
  return [{sourceId:s.id,sourceFingerprint:fingerprint(s),name:s.name,publication:s.publication.title,baseRank:sys.level.value,cost:Number(sys.time.value),rangeFt:Number(range[1]),cantrip:false,focus:sys.traits.value.includes('focus'),traits:sys.traits.value,traditions:sys.traits.traditions,
   target:'area',targetText:'',profiles,area:{type:'burst',value:sys.area.value},areaConditionOnly:true,manualFollowups:['Emotion effects on a calmed creature are not suppressed.']}];
 });
}

/** Basic-save burst spells whose Foundry overlays choose one damage type
 * (Sacred Beasts, Flourishing Flora). */
export function damageChoiceAreaRows(sources,excluded,conditions,fingerprint,checkProgram){
 const dice=/^(\d+)d(\d+)$/;
 const cap=t=>t[0].toUpperCase()+t.slice(1);
 const conditionIds=new Map([...conditions.values()].map(c=>[c.name,c.id]));
 const flora=/^<p>[^.@]+\. All creatures in the target area take (\d+)d(\d+) damage\.[^<]+<\/p>\s*<ul>\s*<li><strong>Cacti<\/strong> Piercing damage, and @Damage\[\(@item\.level\)\[bleed\]\] damage on a critical failure\.<\/li>\s*<li><strong>Flowers<\/strong> Poison damage, and @UUID\[Compendium\.pf2e\.conditionitems\.Item\.Dazzled\] for (\d+) rounds on a critical failure\.<\/li>\s*<li><strong>Fruits<\/strong> Bludgeoning damage, and @UUID\[Compendium\.pf2e\.conditionitems\.Item\.Clumsy\]\{Clumsy (\d+)\} for (\d+) rounds on a critical failure\.<\/li>\s*<li><strong>Roots<\/strong> Bludgeoning damage, and the affected creatures fall @UUID\[Compendium\.pf2e\.conditionitems\.Item\.Prone\] on a critical failure\.<\/li>\s*<\/ul>\s*<hr \/>\s*<p><strong>Heightened \(\+(\d+)\)<\/strong> The damage increases by (\d+)d(\d+), and the persistent bleed damage from cacti increases by 1\.<\/p>$/;
 return [...sources.values()].flatMap(s=>{
  const sys=s.system,html=sys?.description?.value??'';
  if(s.type!=='spell'||s.parentId!==null||excluded.has(s.id)||!s.publication.remaster)return [];
  const fl=flora.exec(html);
  if(fl){
   const range=/^(\d+) feet$/.exec(sys.range?.value??''),dazzledId=conditionIds.get('Dazzled'),clumsyId=conditionIds.get('Clumsy'),proneId=conditionIds.get('Prone');
   if(sys.area?.type!=='burst'||!range||sys.target?.value||sys.defense?.save?.basic!==true||sys.defense.save.statistic!=='reflex'||Object.keys(sys.damage??{}).length||!/^[123]$/.test(String(sys.time?.value))||sys.duration?.value||fl[2]!==fl[8]||!dazzledId||!clumsyId||!proneId)throw Error('Unread flourishing flora spell '+s.id);
   const baseRank=sys.level.value,profiles={};
   const variants=[
    {key:'cacti',sourceLabel:'Cacti (Piercing + Bleed)',type:'piercing',crit:rank=>[{primitive:'damage.combat-application',using:'shared-amount',input:{recipient:'recipient',type:'piercing',multiplier:2,valueBinding:'prior-shared-roll',persistent:[{formula:String(rank),type:'bleed'}]}}]},
    {key:'flowers',sourceLabel:'Flowers (Poison + Dazzled)',type:'poison',crit:()=>[{primitive:'damage.combat-application',using:'shared-amount',input:{recipient:'recipient',type:'poison',multiplier:2,valueBinding:'prior-shared-roll'}},{primitive:'condition.apply',input:{recipient:'recipient',conditionId:dazzledId,name:'Dazzled',value:null,duration:{value:Number(fl[3]),unit:'round'}}}]},
    {key:'fruits',sourceLabel:'Fruits (Bludgeoning + Clumsy)',type:'bludgeoning',crit:()=>[{primitive:'damage.combat-application',using:'shared-amount',input:{recipient:'recipient',type:'bludgeoning',multiplier:2,valueBinding:'prior-shared-roll'}},{primitive:'condition.apply',input:{recipient:'recipient',conditionId:clumsyId,name:'Clumsy',value:Number(fl[4]),duration:{value:Number(fl[5]),unit:'round'}}}]},
    {key:'roots',sourceLabel:'Roots (Bludgeoning + Prone)',type:'bludgeoning',crit:()=>[{primitive:'damage.combat-application',using:'shared-amount',input:{recipient:'recipient',type:'bludgeoning',multiplier:2,valueBinding:'prior-shared-roll'}},{primitive:'condition.apply',input:{recipient:'recipient',conditionId:proneId,name:'Prone',value:null,duration:null}}]},
   ];
   for(let rank=baseRank;rank<=10;rank++){
    const formula=(Number(fl[1])+Math.floor((rank-baseRank)/Number(fl[6]))*Number(fl[7]))+'d'+fl[2];
    profiles[String(rank)]={alternatives:Object.fromEntries(variants.map(v=>{
     const hit=multiplier=>[{primitive:'damage.combat-application',using:'shared-amount',input:{recipient:'recipient',type:v.type,multiplier,valueBinding:'prior-shared-roll'}}];
     const program=[{primitive:'check.roll',result:'shared-amount',input:{kind:'amount',actor:'origin',formula,rollPolicy:'shared-action'}},
      {primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic:'reflex',actor:'recipient',basic:true}},
      {primitive:'composition.branch',input:{on:'save-degree',branches:{criticalFailure:v.crit(rank),failure:hit(1),success:hit(0.5),criticalSuccess:[]}}}];
     checkProgram(program,s.id,rank);return [v.key,program];
    }))};
   }
   return [{sourceId:s.id,sourceFingerprint:fingerprint(s),name:s.name,publication:s.publication.title,baseRank,cost:Number(sys.time.value),rangeFt:Number(range[1]),cantrip:false,focus:sys.traits.value.includes('focus'),traits:sys.traits.value,traditions:sys.traits.traditions,
    target:'area',targetText:'',area:{type:'burst',value:sys.area.value},castChoice:{alternatives:variants.map(({key,sourceLabel})=>({key,sourceLabel}))},profiles}];
  }
  if(!sys.overlays)return [];
  const overs=Object.values(sys.overlays);
  if(overs.length<2||!overs.every(o=>o.overlayType==='override'&&o.system?.damage&&!o.system?.time&&!o.system?.area))return [];
  const range=/^(\d+) feet$/.exec(sys.range?.value??'');
  if(sys.area?.type!=='burst'||!range||sys.target?.value||sys.defense?.save?.basic!==true||Object.keys(sys.damage??{}).length||!/^[123]$/.test(String(sys.time?.value))||sys.duration?.value)return [];
  const options=overs.map(o=>{
   const [[id,p]=[],...more]=Object.entries(o.system.damage??{});
   const h=o.system.heightening;
   if(!p||more.length||p.category||p.applyMod||p.materials?.length||!dice.test(p.formula)||h?.type!=='interval'||!Number.isSafeInteger(h.interval)||!dice.test(h.damage?.[id]??''))return null;
   const [,bn,bd]=dice.exec(p.formula),[,inN,inD]=dice.exec(h.damage[id]);
   if(bd!==inD)return null;
   return {type:p.type,baseN:Number(bn),die:Number(bd),incN:Number(inN),interval:h.interval};
  });
  if(options.some(o=>!o)||new Set(options.map(o=>o.type)).size!==options.length)return [];
  const [first]=options;
  if(!options.every(o=>o.baseN===first.baseN&&o.die===first.die&&o.incN===first.incN&&o.interval===first.interval))return [];
  const baseFormula=first.baseN+'d'+first.die,incFormula=first.incN+'d'+first.die;
  if(!html.includes('dealing '+baseFormula+' damage')||!html.includes('The damage increases by '+incFormula)||!options.every(o=>html.includes(o.type)))return [];
  const sorted=[...options].sort((a,b)=>a.type.localeCompare(b.type)),baseRank=sys.level.value,profiles={};
  for(let rank=baseRank;rank<=10;rank++){
   const formula=(first.baseN+Math.floor((rank-baseRank)/first.interval)*first.incN)+'d'+first.die;
   profiles[String(rank)]={alternatives:Object.fromEntries(sorted.map(({type})=>{
    const hit=multiplier=>[{primitive:'damage.combat-application',using:'shared-amount',input:{recipient:'recipient',type,multiplier,valueBinding:'prior-shared-roll'}}];
    const program=[{primitive:'check.roll',result:'shared-amount',input:{kind:'amount',actor:'origin',formula,rollPolicy:'shared-action'}},
     {primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic:sys.defense.save.statistic,actor:'recipient',basic:true}},
     {primitive:'composition.branch',input:{on:'save-degree',branches:{criticalFailure:hit(2),failure:hit(1),success:hit(0.5),criticalSuccess:[]}}}];
    checkProgram(program,s.id,rank);return [type,program];
   }))};
  }
  const followups=sys.requirements?['Requirements: '+sys.requirements]:[];
  return [{sourceId:s.id,sourceFingerprint:fingerprint(s),name:s.name,publication:s.publication.title,baseRank,cost:Number(sys.time.value),rangeFt:Number(range[1]),cantrip:false,focus:sys.traits.value.includes('focus'),traits:sys.traits.value,traditions:sys.traits.traditions,
   target:'area',targetText:'',area:{type:'burst',value:sys.area.value},castChoice:{alternatives:sorted.map(({type})=>({key:type,sourceLabel:cap(type)}))},profiles,...(followups.length?{manualFollowups:followups}:{})}];
 });
}

/** Multi-target ally spells that grant Quickened for a bounded set of actions
 * (Loose Time's Arrow). */
export function quickenedAllyRows(sources,excluded,conditions,fingerprint,checkProgram){
 const conditionIds=new Map([...conditions.values()].map(c=>[c.name,c.id]));
 const said=/^<p>[^.@]+\. All affected targets are @UUID\[Compendium\.pf2e\.conditionitems\.Item\.Quickened\]\. They can use the extra action only to Step or Stride\.<\/p>$/;
 return [...sources.values()].flatMap(s=>{
  const sys=s.system,html=sys?.description?.value??'';
  if(s.type!=='spell'||s.parentId!==null||excluded.has(s.id)||!s.publication.remaster||!said.test(html))return [];
  const range=/^(\d+) feet$/.exec(sys.range?.value??''),max=/^up to (\d+) creatures$/.exec(sys.target?.value??''),quickenedId=conditionIds.get('Quickened');
  if(!range||!max||!quickenedId||sys.defense||sys.area||!/^[123]$/.test(String(sys.time?.value))||sys.duration?.value!=='until the end of your next turn'||sys.duration.sustained||sys.heightening)throw Error('Unread quickened ally spell '+s.id);
  const baseRank=sys.level.value,profiles={};
  for(let rank=baseRank;rank<=10;rank++){
   const program=[{primitive:'condition.apply',input:{recipient:'recipient',conditionId:quickenedId,name:'Quickened',value:1,extraActions:['step','stride'],duration:{boundary:'end',owner:'origin',turn:'next'}}}];
   checkProgram(program,s.id,rank);profiles[String(rank)]=program;
  }
  return [{sourceId:s.id,sourceFingerprint:fingerprint(s),name:s.name,publication:s.publication.title,baseRank,cost:Number(sys.time.value),rangeFt:Number(range[1]),cantrip:false,focus:sys.traits.value.includes('focus'),traits:sys.traits.value,traditions:sys.traits.traditions,
   target:'ally',targetText:sys.target.value,directCondition:true,targetRanks:Object.fromEntries(Array.from({length:11-baseRank},(_,i)=>[String(baseRank+i),Number(max[1])])),profiles}];
 });
}

/** Ranged spell attacks that can be repeated within their duration:
 * Camel Spit (non-sustained, up to 2 repeats) and Spectral Blade (sustained). */
export function repeatableAttackRows(sources,excluded,conditions,fingerprint,checkProgram){
 const conditionIds=new Map([...conditions.values()].map(c=>[c.name,c.id]));
 const camel=/^<p>[^.@]+\. You can spit at a foe once you finish Casting the Spell and can repeat the attack once on each of your subsequent turns by taking a single action, which has the acid, attack, and concentrate traits\. After your third spit attack, the spell ends\. When you attack with camel spit, make a ranged spell attack roll against a creature within (\d+) feet, dealing (\d+)d(\d+) acid damage and causing the target to be @UUID\[Compendium\.pf2e\.conditionitems\.Item\.Dazzled\] for 1 round if you hit\. On a critical hit, you deal double damage and the target takes @Damage\[@item\.level\[persistent,acid\]\] damage\.<\/p>\s*<hr \/>\s*<p><strong>Heightened \(\+(\d+)\)<\/strong> The damage increases by (\d+)d(\d+), and the persistent damage on a critical hit is increased by 1\.<\/p>$/;
 const blade=/^<p>[^.@]+\. You throw the blade when you Cast this Spell and the first time you Sustain this spell on subsequent turns, making a ranged spell attack against the AC of a creature within (\d+) feet\. On a hit, you deal (\d+)d(\d+) spirit damage \(or double damage on a critical hit\)\. These attacks ignore any circumstance bonuses the target has to AC\.<\/p><hr \/><p><strong>Heightened \(\+(\d+)\)<\/strong> The damage increases by (\d+)d(\d+)\.<\/p>$/;
 return [...sources.values()].flatMap(s=>{
  const sys=s.system,html=sys?.description?.value??'';
  if(s.type!=='spell'||s.parentId!==null||excluded.has(s.id)||!s.publication.remaster||!sys.traits?.value?.includes('attack'))return [];
  const c=html.includes('After your third spit attack')?camel.exec(html):null;
  const b=html.includes('conjure a spectral throwing blade')?blade.exec(html):null;
  if(!c&&!b)return [];
  const [[id,part]=[],...others]=Object.entries(sys.damage??{}),baseRank=sys.level.value,profiles={};
  if(c){
   const dazzledId=conditionIds.get('Dazzled');
   if(!dazzledId||others.length||part.formula!==c[2]+'d'+c[3]||part.type!=='acid'||sys.heightening?.damage?.[id]!==c[5]+'d'+c[6]||c[3]!==c[6]||sys.heightening.interval!==Number(c[4])||sys.duration?.value!=='1 minute'||sys.duration.sustained)throw Error('Unread repeatable attack spell '+s.id);
   for(let rank=baseRank;rank<=10;rank++){
    const formula=(Number(c[2])+Math.floor((rank-baseRank)/Number(c[4]))*Number(c[5]))+'d'+c[3];
    const dazzled={primitive:'condition.apply',input:{recipient:'recipient',conditionId:dazzledId,name:'Dazzled',value:null,duration:{value:1,unit:'round'}}};
    const program=[{primitive:'check.roll',result:'attack-degree',input:{kind:'attack',statistic:'spell-attack',actor:'origin',rangeMode:'ranged'}},
     {primitive:'composition.branch',input:{on:'attack-degree',branches:{
      criticalFailure:[],failure:[],
      success:[{primitive:'damage.combat-application',input:{recipient:'recipient',packets:[{formula,type:'acid'}],multiplier:1,rounding:'whole-roll'}},dazzled],
      criticalSuccess:[{primitive:'damage.combat-application',input:{recipient:'recipient',packets:[{formula,type:'acid'}],multiplier:2,rounding:'whole-roll',persistent:[{formula:String(rank),type:'acid'}]}},dazzled]
     }}}];
    checkProgram(program,s.id,rank);profiles[String(rank)]=program;
   }
   return [{sourceId:s.id,sourceFingerprint:fingerprint(s),name:s.name,publication:s.publication.title,baseRank,cost:Number(sys.time.value),rangeFt:Number(c[1]),rangeText:'',cantrip:false,focus:sys.traits.value.includes('focus'),traits:sys.traits.value,traditions:sys.traits.traditions,
    target:'enemy',targetText:'',attack:true,sustainRepeat:{rounds:10,maxRepeats:2,sustained:false},profiles}];
  }
  if(others.length||part.formula!==b[2]+'d'+b[3]||part.type!=='spirit'||sys.heightening?.damage?.[id]!==b[5]+'d'+b[6]||b[3]!==b[6]||sys.heightening.interval!==Number(b[4])||sys.duration?.value!=='1 minute')throw Error('Unread spectral blade spell '+s.id);
  for(let rank=baseRank;rank<=10;rank++){
   const formula=(Number(b[2])+Math.floor((rank-baseRank)/Number(b[4]))*Number(b[5]))+'d'+b[3];
   const program=[{primitive:'check.roll',result:'attack-degree',input:{kind:'attack',statistic:'spell-attack',actor:'origin',rangeMode:'ranged'}},
    {primitive:'composition.branch',input:{on:'attack-degree',branches:{
     criticalFailure:[],failure:[],
     success:[{primitive:'damage.combat-application',input:{recipient:'recipient',packets:[{formula,type:'spirit'}],multiplier:1,rounding:'whole-roll'}}],
     criticalSuccess:[{primitive:'damage.combat-application',input:{recipient:'recipient',packets:[{formula,type:'spirit'}],multiplier:2,rounding:'whole-roll'}}]
    }}}];
   checkProgram(program,s.id,rank);profiles[String(rank)]=program;
  }
  return [{sourceId:s.id,sourceFingerprint:fingerprint(s),name:s.name,publication:s.publication.title,baseRank,cost:Number(sys.time.value),rangeFt:Number(b[1]),rangeText:'',cantrip:false,focus:sys.traits.value.includes('focus'),traits:sys.traits.value,traditions:sys.traits.traditions,
   target:'enemy',targetText:'',attack:true,sustainRepeat:{rounds:10},manualFollowups:['These attacks do not yet ignore circumstance bonuses to AC.'],profiles}];
 });
}

/** Sustained save spells whose degrees apply conditions, weaknesses, or
 * reaction prohibitions (Leaden Steps, Roaring Applause). */
export function sustainedSaveEffectRows(sources,excluded,conditions,fingerprint,checkProgram){
 const conditionIds=new Map([...conditions.values()].map(c=>[c.name,c.id]));
 const leaden=/^<p>[^.@]+\. The target attempts a Fortitude saving throw\.<\/p><hr \/><p><strong>Critical Success<\/strong> The target is unaffected\.<\/p>\s*<p><strong>Success<\/strong> The target is @UUID\[Compendium\.pf2e\.conditionitems\.Item\.Encumbered\] and has weakness (\d+) to electricity until the end of your next turn\. The spell can't be sustained\.<\/p>\s*<p><strong>Failure<\/strong> The target is encumbered and has weakness (\d+) to electricity\.<\/p>\s*<p><strong>Critical Failure<\/strong> The target is encumbered and has weakness (\d+) to electricity\.<\/p>\s*<p>@UUID\[[^\]]+\]<\/p><hr \/><p><strong>Heightened \(\+(\d+)\)<\/strong> The weakness increases by (\d+)\.<\/p>$/;
 const applause=/^<p>[^.@]+\. The target of this spell must be able to see, hear, or otherwise understand you\. The target must attempt a Will save\.<\/p><hr \/><p><strong>Critical Success<\/strong> The target is unaffected\.<\/p>\s*<p><strong>Success<\/strong> The target becomes mildly distracted and applauds while it isn't fully occupied\. It can't use reactions\.<\/p>\s*<p><strong>Failure<\/strong> The target applauds you so vigorously that it can't use reactions and is @UUID\[Compendium\.pf2e\.conditionitems\.Item\.Slowed\]\{Slowed 1\}\. The applause is so involved that it has the manipulate trait\. This triggers reactions based on the manipulate trait at the start of the target's turn\.<\/p>\s*<p><strong>Critical Failure<\/strong> As failure, plus the target is so distracted by its vigorous applauding of you that it's @UUID\[Compendium\.pf2e\.conditionitems\.Item\.Fascinated\] with you\.<\/p><hr \/><p><strong>Heightened \((\d+)th\)<\/strong> You can target up to (\d+) creatures\.<\/p>$/;
 return [...sources.values()].flatMap(s=>{
  const sys=s.system,html=sys?.description?.value??'';
  if(s.type!=='spell'||s.parentId!==null||excluded.has(s.id)||!s.publication.remaster||!sys.duration?.sustained)return [];
  const l=leaden.exec(html),a=applause.exec(html);
  if(!l&&!a)return [];
  const range=/^(\d+) feet$/.exec(sys.range?.value??''),baseRank=sys.level.value,profiles={};
  if(l){
   const encId=conditionIds.get('Encumbered');
   if(!range||!encId||sys.defense?.save?.statistic!=='fortitude'||sys.defense.save.basic||sys.duration.value!=='1 minute'||sys.target?.value!=='1 creature')throw Error('Unread leaden steps spell '+s.id);
   const succEnd={boundary:'end',owner:'origin',turn:'next'},sustEnd={kind:'maximum',value:10,unit:'round'};
   const enc=duration=>({primitive:'condition.apply',input:{recipient:'recipient',conditionId:encId,name:'Encumbered',value:null,duration}});
   const weak=(value,duration)=>({primitive:'effect.damage-defense',input:{recipient:'recipient',defenses:[{defense:'weakness',damageType:'electricity',value}],duration}});
   for(let rank=baseRank;rank<=10;rank++){
    const add=Math.floor((rank-baseRank)/Number(l[4]))*Number(l[5]);
    const program=[{primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic:'fortitude',actor:'recipient',basic:false}},
     {primitive:'composition.branch',input:{on:'save-degree',branches:{
      criticalSuccess:[],
      success:[enc(succEnd),weak(Number(l[1])+add,succEnd)],
      failure:[enc(sustEnd),weak(Number(l[2])+add,sustEnd)],
      criticalFailure:[enc(sustEnd),weak(Number(l[3])+add,sustEnd)]
     }}}];
    checkProgram(program,s.id,rank);profiles[String(rank)]=program;
   }
   return [{sourceId:s.id,sourceFingerprint:fingerprint(s),name:s.name,publication:s.publication.title,baseRank,cost:Number(sys.time.value),rangeFt:Number(range[1]),cantrip:false,focus:sys.traits.value.includes('focus'),traits:sys.traits.value,traditions:sys.traits.traditions,
    target:'enemy',targetText:sys.target.value,profiles}];
  }
  const slowId=conditionIds.get('Slowed'),fascId=conditionIds.get('Fascinated');
  if(!range||!slowId||!fascId||sys.defense?.save?.statistic!=='will'||sys.defense.save.basic||sys.duration.value!=='10 minutes'||sys.target?.value!=='1 creature')throw Error('Unread roaring applause spell '+s.id);
  const sustEnd={kind:'maximum',value:100,unit:'round'};
  const noReact={primitive:'effect.timed-property',input:{recipient:'recipient',property:'reactions-prohibited',duration:sustEnd}};
  const slowed={primitive:'condition.apply',input:{recipient:'recipient',conditionId:slowId,name:'Slowed',value:1,duration:sustEnd}};
  const fasc={primitive:'condition.apply',input:{recipient:'recipient',conditionId:fascId,name:'Fascinated',value:null,duration:sustEnd}};
  for(let rank=baseRank;rank<=10;rank++){
   const program=[{primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic:'will',actor:'recipient',basic:false}},
    {primitive:'composition.branch',input:{on:'save-degree',branches:{
     criticalSuccess:[],success:[noReact],failure:[noReact,slowed],criticalFailure:[noReact,slowed,fasc]
    }}}];
   checkProgram(program,s.id,rank);profiles[String(rank)]=program;
  }
  return [{sourceId:s.id,sourceFingerprint:fingerprint(s),name:s.name,publication:s.publication.title,baseRank,cost:Number(sys.time.value),rangeFt:Number(range[1]),cantrip:false,focus:sys.traits.value.includes('focus'),traits:sys.traits.value,traditions:sys.traits.traditions,
   target:'enemy',targetText:sys.target.value,targetHeightening:{rank:Number(a[1]),max:Number(a[2])},manualFollowups:['The manipulate trigger at the start of the target\'s turn on Failure/Critical Failure is not automated.'],profiles}];
 });
}

/** Forced-movement single-target save with caster-chosen direction (Tidal Surge). */
export function tidalSurgeRows(sources,excluded,fingerprint,checkProgram){
 const said=/^<p>[^.@]+\. You move the target up to (\d+) feet in any direction along the ground or 20 feet through a body of water\. An unwilling target can attempt a Fortitude save, and it avoids being moved if it succeeds\.<\/p>$/;
 return [...sources.values()].flatMap(s=>{
  const sys=s.system,html=sys?.description?.value??'';
  if(s.type!=='spell'||s.parentId!==null||excluded.has(s.id)||!s.publication.remaster||!said.test(html))return [];
  const m=said.exec(html),range=/^(\d+) feet$/.exec(sys.range?.value??'');
  if(!range||sys.defense?.save?.statistic!=='fortitude'||sys.defense.save.basic||sys.target?.value!=='1 creature'||!/^[123]$/.test(String(sys.time?.value)))throw Error('Unread tidal surge spell '+s.id);
  const feet=Number(m[1]),baseRank=sys.level.value,profiles={};
  const push=[{primitive:'movement.forced',input:{recipient:'recipient',direction:'chosen',feet}}];
  for(let rank=baseRank;rank<=10;rank++){
   const program=[{primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic:'fortitude',actor:'recipient',basic:false}},
    {primitive:'composition.branch',input:{on:'save-degree',when:{degree:'failure'},then:push}},
    {primitive:'composition.branch',input:{on:'save-degree',when:{degree:'criticalFailure'},then:push}}];
   checkProgram(program,s.id,rank);profiles[String(rank)]=program;
  }
  return [{sourceId:s.id,sourceFingerprint:fingerprint(s),name:s.name,publication:s.publication.title,baseRank,cost:Number(sys.time.value),rangeFt:Number(range[1]),cantrip:false,focus:sys.traits.value.includes('focus'),traits:sys.traits.value,traditions:sys.traits.traditions,
   target:'enemy',targetText:sys.target.value,directionChoice:'forced-movement',manualFollowups:['Moving 20 feet through a body of water is not automated.'],profiles}];
 });
}

/** Save spells whose Foundry overlays offer a conditional stronger variant
 * (Cry of Destruction, Crisis of Faith). */
export function conditionalSaveChoiceRows(sources,excluded,conditions,fingerprint,checkProgram){
 const conditionIds=new Map([...conditions.values()].map(c=>[c.name,c.id]));
 const cry=/^<p>[^.@]+\. Each creature and unattended object in the area takes (\d+)d(\d+) sonic damage\. If you already dealt damage to an enemy this turn with a Strike or spell, increase the damage dice from this spell to d(\d+)s\.<\/p>\s*<hr \/>\s*<p><strong>Heightened \(\+(\d+)\)<\/strong> The damage increases by (\d+)d(\d+)\.<\/p>$/;
 const crisis=/^<p>You assault the target's faith, riddling the creature with doubt and mental turmoil that deal (\d+)d(\d+) mental damage, or (\d+)d(\d+) mental damage if it can cast divine spells\. The effects are determined by its Will save\.<\/p>\s*<p>[^.@]+\.<\/p>\s*<hr \/>\s*<p><strong>Critical Success<\/strong> The target is unaffected\.<\/p>\s*<p><strong>Success<\/strong> The target takes half damage\.<\/p>\s*<p><strong>Failure<\/strong> The target takes full damage; if the target can cast divine spells, it's @UUID\[Compendium\.pf2e\.conditionitems\.Item\.Stupefied\]\{Stupefied 1\} for 1 round\.<\/p>\s*<p><strong>Critical Failure<\/strong> The target takes double damage, is @UUID\[Compendium\.pf2e\.conditionitems\.Item\.Stupefied\]\{Stupefied 1\} for 1 round, and can't cast divine spells for 1 round\.<\/p>\s*<hr \/>\s*<p><strong>Heightened \(\+(\d+)\)<\/strong> The damage increases by (\d+)d(\d+) \(or by (\d+)d(\d+) if the target is a divine spellcaster\)\.<\/p>$/;
 return [...sources.values()].flatMap(s=>{
  const sys=s.system,html=sys?.description?.value??'';
  if(s.type!=='spell'||s.parentId!==null||excluded.has(s.id)||!s.publication.remaster)return [];
  const k=cry.exec(html),f=crisis.exec(html);
  if(!k&&!f)return [];
  const baseRank=sys.level.value,profiles={};
  if(k){
   if(sys.area?.type!=='cone'||sys.defense?.save?.statistic!=='fortitude'||!sys.defense.save.basic||sys.damage?.['0']?.formula!==k[1]+'d'+k[2]||sys.heightening?.damage?.['0']!==k[5]+'d'+k[6]||k[2]!==k[6])throw Error('Unread cry of destruction spell '+s.id);
   for(let rank=baseRank;rank<=10;rank++){
    const dice=Number(k[1])+Math.floor((rank-baseRank)/Number(k[4]))*Number(k[5]);
    const prog=die=>{
     const hit=multiplier=>[{primitive:'damage.combat-application',using:'shared-amount',input:{recipient:'recipient',type:'sonic',multiplier,valueBinding:'prior-shared-roll'}}];
     const p=[{primitive:'check.roll',result:'shared-amount',input:{kind:'amount',actor:'origin',formula:dice+'d'+die,rollPolicy:'shared-action'}},
      {primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic:'fortitude',actor:'recipient',basic:true}},
      {primitive:'composition.branch',input:{on:'save-degree',branches:{criticalFailure:hit(2),failure:hit(1),success:hit(0.5),criticalSuccess:[]}}}];
     checkProgram(p,s.id,rank);return p;
    };
    profiles[String(rank)]={alternatives:{standard:prog(k[2]),empowered:prog(k[3])}};
   }
   return [{sourceId:s.id,sourceFingerprint:fingerprint(s),name:s.name,publication:s.publication.title,baseRank,cost:Number(sys.time.value),rangeFt:sys.area.value,cantrip:false,focus:sys.traits.value.includes('focus'),traits:sys.traits.value,traditions:sys.traits.traditions,
    target:'area',targetText:'',area:{type:'cone',value:sys.area.value},castChoice:{alternatives:[{key:'standard',sourceLabel:'Standard (d8)'},{key:'empowered',sourceLabel:'Dealt Damage This Turn (d12)'}]},manualFollowups:['Damage to unattended objects is not automated.'],profiles}];
  }
  const range=/^(\d+) feet$/.exec(sys.range?.value??''),stupId=conditionIds.get('Stupefied');
  if(!range||!stupId||sys.defense?.save?.statistic!=='will'||sys.defense.save.basic||sys.target?.value!=='1 creature'||sys.damage?.['0']?.formula!==f[1]+'d'+f[2]||sys.heightening?.damage?.['0']!==f[6]+'d'+f[7])throw Error('Unread crisis of faith spell '+s.id);
  const stup={primitive:'condition.apply',input:{recipient:'recipient',conditionId:stupId,name:'Stupefied',value:1,duration:{value:1,unit:'round'}}};
  for(let rank=baseRank;rank<=10;rank++){
   const steps=Math.floor((rank-baseRank)/Number(f[5]));
   const build=(baseN,die,incN,divine)=>{
    const formula=(Number(baseN)+steps*Number(incN))+'d'+die;
    const dmg=multiplier=>({primitive:'damage.combat-application',input:{recipient:'recipient',packets:[{formula,type:'mental'}],multiplier,rounding:'whole-roll'}});
    const p=[{primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic:'will',actor:'recipient',basic:false}},
     {primitive:'composition.branch',input:{on:'save-degree',branches:{
      criticalSuccess:[],success:[dmg(0.5)],
      failure:divine?[dmg(1),stup]:[dmg(1)],
      criticalFailure:[dmg(2),stup]
     }}}];
    checkProgram(p,s.id,rank);return p;
   };
   profiles[String(rank)]={alternatives:{standard:build(f[1],f[2],f[6],false),divine:build(f[3],f[4],f[8],true)}};
  }
  return [{sourceId:s.id,sourceFingerprint:fingerprint(s),name:s.name,publication:s.publication.title,baseRank,cost:Number(sys.time.value),rangeFt:Number(range[1]),cantrip:false,focus:sys.traits.value.includes('focus'),traits:sys.traits.value,traditions:sys.traits.traditions,
   target:'enemy',targetText:sys.target.value,castChoice:{alternatives:[{key:'standard',sourceLabel:'Standard (d6)'},{key:'divine',sourceLabel:'Target Casts Divine Spells (d8)'}]},manualFollowups:['Critical Failure prohibition on casting divine spells for 1 round is not automated.'],profiles}];
 });
}
