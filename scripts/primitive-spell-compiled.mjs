import {savePenaltySteps} from '../src/lib/rules/core/savePenaltySteps.mjs';
/** Programs of the spells whose compiled entry grants only timed defenses and
 * healing. The entry read the linked Foundry effect; this states the same grants
 * as primitive steps. A grant with a modifier in it stays on the timed effect
 * the spell carries itself (`compiledSpells.ts`), so each spell has one route. */
export function compiledBenefitRows(entries,sources,fingerprint,checkProgram){
 return entries.flatMap(entry=>{
  const effect=entry.actions?.[0]?.effects[0];
  if(effect?.type!=='spell.timed-benefit')return [];
  const {target,rangeFt,only,wears,ranks}=effect.data,grants=ranks.flatMap(r=>r.grants);
  // The healing step refuses a target it cannot heal; nothing else limits a recipient here.
  // What the caster picks is settled by the timed effect.
  // One that wears away is told from its running spell.
  if(wears||ranks.some(r=>r.choices)||grants.some(g=>g.kind!=='damage-defense'&&g.kind!=='fast-healing')||only&&!grants.some(g=>g.kind==='fast-healing'&&g.heals===only))return [];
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
/** Conditions that nothing takes away on its own: without a duration they are permanent. */
const endless=new Set(['Blinded','Deafened','Dazzled','Enfeebled','Clumsy','Stupefied']);
/** What a spell does to a creature that is no printed condition. */
const nativeConditions={'No Reactions':'native:no-reactions','No Divine Spells':'native:no-divine-spells','Ill Omen':'native:ill-omen'};
/** How long a condition from a save lasts. One counted from the caster's turn is a number of rounds. */
function lifetime({durationRounds,expiresOn,expiresAt,sustainRounds},permanent=false){
 if(sustainRounds)return {duration:{kind:'maximum',value:sustainRounds,unit:'round'}};
 if(durationRounds===undefined)return permanent?{duration:null}:{};
 if(expiresOn==='caster'&&expiresAt==='start')return {duration:{value:durationRounds,unit:'round'}};
 return durationRounds===1?{duration:{boundary:expiresAt,owner:expiresOn==='caster'?'origin':'recipient',turn:'next'}}:undefined;
}
/** What one degree of success does, after its damage. */
function riders({conditions,forcedMovement},conditionIds,penalties=[],escapes=[],grips=false,interacts=[]){
 const apply=(c,extra={})=>{
  const held=grips&&escapes.includes(c.name),time=held?{}:lifetime(c,endless.has(c.name)),conditionId=conditionIds.get(c.name)??nativeConditions[c.name];
  if(!time||!conditionId)throw Error('No program for '+JSON.stringify(c));
  return {primitive:'condition.apply',input:{recipient:'recipient',conditionId,name:c.name,value:c.value??null,...time,...extra,...(c.triggersManipulateOnTurnStart?{triggersManipulateOnTurnStart:true}:{}),...(escapes.includes(c.name)?{escapeDC:'spell-dc',...(held?{heldBy:'cast-area'}:{})}:{}),...(interacts.includes(c.name)?{interactRecovery:'self'}:{}),...(c.ifDamaged?{valueBinding:'prior-damage',...(c.ifMetal?{recipientMetal:true}:{})}:{})},...(c.ifDamaged?{using:'settled'}:{})};
 };
 const leaves=conditions.map(c=>{
  const lead=c.expiresWhileCondition;
  if(!lead)return conditions.some(o=>o.expiresWhileCondition===c.name)?{...apply(c),result:'condition-grant'}:apply(c);
  return {...apply(c,{lifetimeBinding:{kind:'effective-condition',conditionId:conditionIds.get(lead),name:lead}}),using:'condition-grant'};
 });
 return [...leaves,...savePenaltySteps(penalties),...(forcedMovement?[{primitive:'movement.forced',input:{recipient:'recipient',...forcedMovement}}]:[])];
}
/** One spell from its casts with each choice, which differ in nothing but their programs. */
function chosen(casts,choices){
 const [{profiles,traits:_t,...shape},...others]=casts;
 if(others.some(({profiles:_p,traits:_u,...o})=>JSON.stringify(o)!==JSON.stringify(shape)))throw Error('Choices of one spell differ in more than their results');
 return {...shape,castChoice:{alternatives:choices.map(({key,label})=>({key,sourceLabel:label})),...(choices[0].decidedBy?{decidedBy:choices[0].decidedBy}:{})},profiles:Object.fromEntries(Object.keys(profiles).map(rank=>[rank,{alternatives:Object.fromEntries(casts.map((c,i)=>[choices[i].key,c.profiles[rank]]))}]))};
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
  const {choice,save,basic,target,hostileOnly,groundedOnly,livingOnly,undeadOnly,requiresPerceivingOrigin,draws,grips,ranks,initial,rounds,sustained,difficult,concealment,affliction,first,gain,spares,effectTraits,immunity,saveModifiers,automatic}=effect.data,s=sources.get(entry.sourceId),sys=s.system,traits=sys.traits.value,inArea=target.kind==='area',profiles={};
  const allImmune=immunity?.scope==='all-casters'&&immunity.degrees?.length===4&&immunity.seconds>0?(immunity.seconds%3600===0?{value:immunity.seconds/3600,unit:'hour'}:immunity.seconds%60===0?{value:immunity.seconds/60,unit:'minute'}:{value:immunity.seconds/6,unit:'round'}):undefined;
  // A failed save starts the spell's affliction; its result is the first stage.
  const catches=!affliction?[]:['failure','criticalFailure',...(affliction.immuneSeconds?['criticalSuccess']:[])],expose=d=>catches.includes(d)?[{primitive:'affliction.expose',input:{recipient:'recipient',affliction:entry.sourceId+(choice?'/'+choice.key:''),degree:d}}]:[];
  const hurts=ranks.some(r=>r.damage.length),lasting=ranks.some(r=>degrees.some(d=>r.outcomes[d].persistent)),check={primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic:save,actor:'recipient',basic}};
  // One basic packet, or none, leaves only conditions to tell apart by degree.
  const conditionsOnly=!hurts&&!lasting,plain=!automatic&&!inArea&&basic&&!lasting&&ranks.every(r=>r.damage.length===1);
  for(const {rank,damage,outcomes,penalties,escapes,interacts} of ranks){
   // Only a shared roll of an area says who takes a part of it, or what it is made of.
   if(damage.some(p=>p.recipientTrait||p.material)&&(!inArea||damage.length<2||damage.slice(1).some(p=>p.material)))throw Error('No program for this damage: '+entry.sourceId);
   const after=Object.fromEntries(degrees.map(d=>[d,riders(outcomes[d],conditionIds,stays&&!initial?undefined:penalties?.[d],escapes?.[d],grips,interacts?.[d]).concat(expose(d))])),steps=[];
   // What the caster gains from the damage of one type follows that damage.
   const drains=!gain?.damageType?hit=>hit:hit=>hit.length?[{...hit[0],result:'settled'},{primitive:'vitality.temporary-hp',using:'settled',input:{recipient:'origin',valueBinding:'prior-damage',damageType:gain.damageType,duration:{value:gain.rounds,unit:'round'}}}]:hit;
   // A condition that needs the damage to get through reads what it came to.
   const settles=(d,hit)=>!outcomes[d].conditions.some(c=>c.ifDamaged)?hit:!hit.length||gain?.damageType?(()=>{throw Error('No damage to go by: '+entry.sourceId);})():[{...hit[0],result:'settled'},...hit.slice(1)];
   if(gain?.damageType&&(inArea||conditionsOnly||plain))throw Error('No program for what the caster gains: '+entry.sourceId);
   if(first&&(inArea||degrees.some(d=>outcomes[d].damageMultiplier>1||outcomes[d].damageMultiplier===.5||outcomes[d].persistent)))throw Error('No program for damage before the save');
   if(conditionsOnly||plain){
    steps.push(check,...degrees.filter(d=>after[d].length).map(d=>({primitive:'composition.branch',input:{on:'save-degree',when:{degree:d},then:after[d]}})));
    if(plain)steps.push({primitive:'damage.combat-application',using:'save-degree',input:{recipient:'recipient',...damage[0],multiplierBinding:'basic-save-degree'}});
   }else if(automatic){
    // One roll, or a fixed amount, that everyone in the area takes in full.
    if(!inArea||damage.length!==1||damage[0].material||damage[0].recipientTrait||degrees.some(d=>after[d].length||outcomes[d].persistent))throw Error('No program for damage without a save: '+entry.sourceId);
    steps.push({primitive:'check.roll',result:'shared-amount',input:{kind:'amount',actor:'origin',formula:damage[0].formula,rollPolicy:'shared-action'}},{primitive:'damage.combat-application',using:'shared-amount',input:{recipient:'recipient',type:damage[0].type,multiplier:1,valueBinding:'prior-shared-roll'}});
   }else{
    const shared=inArea&&hurts,kinds=damage.some(p=>p.recipientTrait)?{recipientTraits:damage.map(p=>p.recipientTrait??null)}:{},silver=damage[0]?.material?{materials:[damage[0].material]}:{},hit=({damageMultiplier:multiplier,persistent})=>first?[{primitive:'damage.combat-application',input:{recipient:'recipient',packets:[first,...(multiplier?damage:[])],multiplier:1,rounding:'whole-roll'}}]:!multiplier&&!persistent?[]:[shared
     ?{primitive:'damage.combat-application',using:'shared-amount',input:{recipient:'recipient',...(damage.length>1?{types:damage.map(p=>p.type),...kinds,...silver}:{type:damage[0].type}),multiplier,valueBinding:'prior-shared-roll',...lingering(persistent)}}
     :{primitive:'damage.combat-application',input:{recipient:'recipient',packets:multiplier?damage:[],multiplier:multiplier||1,rounding:'whole-roll',...lingering(persistent)}}];
    if(shared)steps.push({primitive:'check.roll',result:'shared-amount',input:{kind:'amount',actor:'origin',...(damage.length>1?{formulas:damage.map(p=>p.formula)}:{formula:damage[0].formula}),rollPolicy:'shared-action'}});
    steps.push(check,{primitive:'composition.branch',input:{on:'save-degree',branches:Object.fromEntries(degrees.map(d=>[d,[...settles(d,drains(hit(outcomes[d]))),...after[d]]]))}});
    if(undeadOnly&&shared){const inner=steps.splice(1);steps.push({primitive:'composition.branch',input:{when:{recipient:{trait:'undead-trait'}},then:inner}});}
   }
   if(gain?.per)steps.push({primitive:'vitality.temporary-hp',input:{recipient:'origin',formula:gain.formula,per:'living-target',duration:{value:gain.rounds,unit:'round'}}});
   if(allImmune)steps.push({primitive:'composition.immunity-window',input:{recipient:'recipient',sourceBinding:'owning-spell',duration:allImmune,outcomePolicy:'all-degrees'}});
   if(stays){
    if(!initial)steps.length=0;
    const hasContact=effect.data.on?.length||sustained||effect.data.lingering||effect.data.moves||effect.data.repeats;
    steps.unshift({primitive:'effect.terrain-zone',input:{anchor:'cast-area',difficult:difficult===true,...(concealment?{concealment:true}:{}),...(effect.data.dismissible?{dismissible:true}:{}),...(hasContact?{contact:{entry:entry.sourceId,rank,...(choice?{choice:choice.key}:{})}}:{}),duration:{...(sustained?{sustained:true}:{}),value:rounds,unit:'round'}}});
   }
   checkProgram(steps,entry.sourceId,rank);profiles[String(rank)]=steps;
  }
  const counts=ranks.filter(r=>r.targets).map(r=>[r.rank,r.targets]),raisedAt=counts[0]?.[0]>sys.level.value&&counts.every(([,n])=>n===counts[0][1])?{targetHeightening:{rank:counts[0][0],max:counts[0][1]}}:counts.length?{targetRanks:Object.fromEntries(ranks.map(r=>[String(r.rank),r.targets??1]))}:{};
  return {cost:action.costs[0].amount,rangeFt:target.rangeFt,...(entry.actions.length>1?{traits:[...new Set([...traits,...action.traits.action.map(t=>t.id)])]}:{}),...(effectTraits?{castTraits:effectTraits}:{}),...(allImmune?{allDegreeImmunity:true}:{}),...(saveModifiers?.length?{saveModifiers}:{}),...(!inArea&&livingOnly?{livingRecipientOnly:true}:{}),...(!inArea&&requiresPerceivingOrigin?{requiresPerceivingOrigin:true}:{}),target:inArea?'area':'enemy',targetText:inArea&&!sys.area?'':sys.target.value,profiles,...(!inArea&&sys.range.value&&sys.range.value!==target.rangeFt+' feet'?{rangeText:sys.range.value}:{}),...(target.heightFt?{rangeText:sys.range.value}:{}),...(inArea?{area:{type:target.shape,value:entry.actions.length>1?ranks[0].sizeFt:sys.area.value,...(target.heightFt?{heightFt:target.heightFt}:{})},...(target.square?{areaSquare:true}:{}),...(automatic?{areaAutomatic:true}:{}),...(!stays?{}:{areaTerrain:true,...(!initial?{delayedAreaSaves:true}:conditionsOnly?{}:{areaTerrainDamage:true})}),...(conditionsOnly&&(!stays||initial)?{areaConditionOnly:true}:{}),...(hostileOnly?{areaRecipients:'enemies'}:{}),...(groundedOnly?{areaGroundedOnly:true}:{}),...(livingOnly?{areaSparesNonliving:true}:{}),...(undeadOnly?{areaUndeadOnly:true}:{}),...(spares?{areaSparesTrait:spares}:{}),...(draws?{areaDrawsIn:true}:{}),...grown(ranks)}:raisedAt)};
 };
 return entries.flatMap(entry=>{
  if(!['spell.save','spell.area'].includes(entry.actions?.[0]?.effects[0]?.type))return [];
  const s=sources.get(entry.sourceId),sys=s.system,traits=sys.traits.value,cantrip=traits.includes('cantrip'),followups=entry.unresolvedClauses.filter(c=>c.startsWith('Not played: ')).map(c=>c.slice(12));
  const choices=entry.actions.map(a=>a.effects[0].data.choice),[first,...more]=choices[0]?[chosen(entry.actions.map(action=>cast(entry,action)),choices)]:entry.actions.map(action=>cast(entry,action)),{cost,rangeFt,target,targetText,...rest}=first;
  return [{sourceId:s.id,sourceFingerprint:fingerprint(s),name:s.name,publication:s.publication.title,baseRank:cantrip?0:sys.level.value,cost,rangeFt,cantrip,focus:traits.includes('focus'),traits,traditions:sys.traits.traditions,target,targetText,...rest,...(more.length?{traits,actionCasts:[first,...more]}:{}),...(followups.length?{manualFollowups:followups}:{})}];
 });
}
/** Programs of the spells that leave a cloud or ground behind and ask for no save. */
export function compiledGroundRows(entries,sources,fingerprint,checkProgram){
 return entries.flatMap(entry=>{
  const effect=entry.actions?.[0]?.effects[0];
  if(effect?.type!=='spell.ground')return [];
  const {target,rounds,difficult,concealment,dismissible,damage,ranks}=effect.data,s=sources.get(entry.sourceId),sys=s.system,traits=sys.traits.value,profiles={};
  for(const {rank,formula} of ranks){
   const steps=[{primitive:'effect.terrain-zone',input:{anchor:'cast-area',difficult:difficult===true,...(concealment?{concealment:true}:{}),...(dismissible?{dismissible:true}:{}),...(damage?{damage:{formula,...damage}}:{}),duration:{value:rounds,unit:'round'}}}];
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
   target:'area',targetText:'',profiles,area:{type:'burst',value:sys.area.value},areaConditionOnly:true}];
 });
}

/** Each compiled graded spell attack executes the same attack, damage and
 * condition primitives as other sources, preserving the degree and cast cost. */
export function compiledAttackRows(entries,sources,conditions,fingerprint,checkProgram){
 const conditionIds=new Map([...conditions.values()].map(c=>[c.name,c.id]));
 return entries.filter(e=>e.sourceKind==='spell'&&e.actions[0]?.effects[0]?.type==='spell.attack').map(e=>{
  const s=sources.get(e.sourceId),sys=s.system;
  const actionCasts=e.actions.map(a=>{
   const {rangeMode,rangeFt,ranks,pull}=a.effects[0].data,profiles={};
   for(const {rank,formula,type,failure,condition} of ranks){
    const check={primitive:'check.roll',result:'attack-degree',input:{kind:'attack',statistic:'spell-attack',actor:'origin',rangeMode}};
    const branch=(multiplier,applies,feet=0)=>[...(multiplier?[{primitive:'damage.combat-application',input:{recipient:'recipient',packets:[{formula,type}],multiplier,rounding:'whole-roll'}}]:[]),...(applies&&condition?[{primitive:'condition.apply',input:{recipient:'recipient',conditionId:conditionIds.get(condition.name),name:condition.name,value:condition.value,duration:{value:condition.rounds,unit:'round'}}}]:[]),...(feet?[{primitive:'movement.forced',input:{recipient:'recipient',direction:'toward',feet}}]:[])];
    const program=feet=>[check,{primitive:'composition.branch',input:{on:'attack-degree',branches:{criticalFailure:[],failure:branch(failure,condition?.onFailure),success:branch(1,true,Math.min(feet,pull?.success??0)),criticalSuccess:branch(2,true,Math.min(feet,pull?.criticalSuccess??0))}}}];
    const at=feet=>{const steps=program(feet);checkProgram(steps,e.sourceId,rank);return steps;};
    profiles[String(rank)]=pull?{alternatives:Object.fromEntries(Array.from({length:1+pull.criticalSuccess/5},(_,i)=>['pull-'+i*5,at(i*5)]))}:at(0);
   }
   return {cost:a.costs[0].amount,rangeFt,target:'enemy',targetText:sys.target.value,traits:sys.traits.value,profiles,...(pull?{variantRanges:Object.fromEntries(Array.from({length:1+pull.criticalSuccess/5},(_,i)=>['pull-'+i*5,rangeFt])),castChoice:{alternatives:Array.from({length:1+pull.criticalSuccess/5},(_,i)=>({key:'pull-'+i*5,sourceLabel:i?'Pull up to '+i*5+' feet':'No pull'}))}}:{})};
  });
  return {sourceId:e.sourceId,sourceFingerprint:fingerprint(s),name:s.name,publication:s.publication.title,baseRank:sys.level.value,cantrip:false,focus:false,traditions:sys.traits.traditions,...actionCasts[0],...(actionCasts.length>1?{actionCasts}:{}),...(e.unresolvedClauses.some(c=>c.startsWith('Not played: '))?{manualFollowups:e.unresolvedClauses.filter(c=>c.startsWith('Not played: ')).map(c=>c.slice(12))}:{})};
 });
}
