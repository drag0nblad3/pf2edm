/** Focus spells that carry or hold a creature, each read whole from its own
 * text like the rows of primitive-spell-own-text.mjs. */
import {allRanks,degreeSave,onDegree,own,row} from './primitive-spell-own-text.mjs';

const carry=feet=>({primitive:'movement.forced',input:{recipient:'recipient',direction:'chosen',feet}});

/** A willing creature sent in a straight line, again or another one at each Sustain (Friendly Push). */
export function willingPushRows(sources,excluded,fingerprint,checkProgram){
 const said=/^<p>You exert magical force to propel a willing creature up to (\d+) feet in a straight line, including upward, though if they aren't on solid ground [^.]+ when the movement ends, they fall\. When you Sustain the spell, you can move them again or choose a new target within range and move them instead\.<\/p>\s*<p>You can cast this spell on an @UUID\[[^\]]+\.Unconscious\] ally, and if you do, the movement from this spell doesn't trigger reactions\.<\/p><hr \/><p><strong>Heightened \((\d)th\)<\/strong> The distance increases to (\d+) feet\.<\/p>\s*<p><strong>Heightened \((\d)th\)<\/strong> The distance increases to (\d+) feet\.<\/p>$/;
 return own(sources,excluded,'to propel a willing creature').map(s=>{
  const sys=s.system,m=said.exec(sys.description.value);
  if(!m||sys.target.value!=='1 willing creature'||sys.area||sys.defense||sys.requirements||Object.keys(sys.damage??{}).length||sys.duration.value!=='1 minute'||sys.duration.sustained!==true||sys.heightening)throw Error('Unread willing push '+s.id);
  const [,first,second,farther,third,farthest]=m.map(Number);
  const profiles=allRanks(s,checkProgram,rank=>[carry(rank>=third?farthest:rank>=second?farther:first)]);
  return row(s,fingerprint,{target:'ally',targetText:sys.target.value,profiles,directCondition:true,directionChoice:'forced-movement',sustainRepeat:{rounds:10},manualFollowups:['Sending the creature straight up, and its fall, are not offered.']});
 });
}

/** A vine that grabs, and carries off whoever fails badly (Grasping Vine). */
export function graspingVineRows(sources,excluded,fingerprint,checkProgram){
 const said=/^<p>A thick, curling vine erupts [^.]+\. If the target is an item, [^.]+\. If the target is a creature, they must attempt a Reflex save\.<\/p><hr \/><p><strong>Critical Success<\/strong> The target is unaffected and the spell ends\.<\/p>\s*<p><strong>Success<\/strong> The target is @UUID\[[^\]]+\.Grabbed\] until the end of your next turn unless it Escapes \(the vine's @UUID\[[^\]]+\.Escape\] DC is equal to your spell DC\) or destroys the vine \(the vine has AC 15 and 10 Hit Points\), at which point the spell ends\.<\/p>\s*<p><strong>Failure<\/strong> The target is grabbed until it Escapes or destroys the vine, at which point the spell ends\. The first time each round you Sustain this spell, you can @UUID\[[^\]]+\.Reposition\] the grabbed target up to 5 feet\.<\/p>\s*<p><strong>Critical Failure<\/strong> As failure, and you can immediately Reposition the target up to (\d+) feet\.<\/p>$/;
 return own(sources,excluded,'A thick, curling vine erupts').map(s=>{
  const sys=s.system,m=said.exec(sys.description.value);
  if(!m||!sys.target.value.endsWith('or Medium or smaller creature that is currently on the ground')||sys.area||sys.defense?.save?.statistic!=='reflex'||sys.defense.save.basic||sys.requirements||Object.keys(sys.damage??{}).length||sys.duration.sustained!==true||sys.heightening)throw Error('Unread grasping vine '+s.id);
  const grab=duration=>({primitive:'condition.apply',input:{recipient:'recipient',conditionId:'conditions:kWc1fhmv9LBiTuei',name:'Grabbed',value:null,duration,escapeDC:'spell-dc'}});
  const minute={value:10,unit:'round'};
  const profiles=allRanks(s,checkProgram,()=>[degreeSave('reflex'),onDegree('criticalFailure',[carry(Number(m[1])),grab(minute)]),onDegree('failure',[grab(minute)]),onDegree('success',[grab({boundary:'end',owner:'origin',turn:'next'})])]);
  return row(s,fingerprint,{target:'enemy',targetText:sys.target.value,profiles,directionChoice:'forced-movement',manualFollowups:['The grab lasts the full minute without being Sustained. Repositioning the target 5 feet on a Sustain, attacking the vine (AC 15, 10 Hit Points) and moving an object are not offered.']});
 });
}

/** A cage of hardened air that holds whoever it closes on (Skyglass Prison). */
export function airCageRows(sources,excluded,fingerprint,checkProgram){
 // One round ends where the cage falls by itself: at the start of the caster's next turn.
 const held=name=>'@UUID\\[[^\\]]+\\.'+name+'\\]',until=' until it Escapes or until the cage is destroyed\\.';
 const said=new RegExp("^<p>[^.]+\\. A creature targeted with this spell must attempt a Fortitude save\\. The cage has AC (\\d+), Hardness (\\d+), and (\\d+) Hit Points, and it's immune to critical hits and precision damage\\. When a creature Escapes or the cage is destroyed, shards of hardened air cut the target creature, dealing (\\d)d(\\d) slashing damage\\. You can Dismiss this spell to destroy the cage\\.<\\/p><hr \\/><p><strong>Critical Success<\\/strong> The target is unaffected\\.<\\/p>\\s*<p><strong>Success<\\/strong> The target is "+held('Immobilized')+until+" The cage is automatically destroyed at the start of your next turn\\.<\\/p>\\s*<p><strong>Failure<\\/strong> The target is immobilized"+until+"<\\/p>\\s*<p><strong>Critical Failure<\\/strong> The target is "+held('Restrained')+until+"<\\/p>");
 return own(sources,excluded,'in a cage that perfectly encases them').map(s=>{
  const sys=s.system,m=said.exec(sys.description.value);
  if(!m||sys.target.value!=='1 creature'||sys.area||sys.defense?.save?.statistic!=='fortitude'||sys.defense.save.basic||sys.requirements||sys.duration.value!=='1 minute'||sys.duration.sustained)throw Error('Unread air cage '+s.id);
  const cage=(conditionId,name,duration={value:10,unit:'round'})=>({primitive:'condition.apply',input:{recipient:'recipient',conditionId,name,value:null,duration,escapeDC:'spell-dc'}});
  const fixed='conditions:eIcWbB5o3pP6OIMe',bound='conditions:VcDeM8A5oI6VqhbM';
  const profiles=allRanks(s,checkProgram,()=>[degreeSave('fortitude'),onDegree('criticalFailure',[cage(bound,'Restrained')]),onDegree('failure',[cage(fixed,'Immobilized')]),onDegree('success',[cage(fixed,'Immobilized',{value:1,unit:'round'})])]);
  return row(s,fingerprint,{target:'enemy',targetText:sys.target.value,profiles,directCondition:true,manualFollowups:['When the cage ends, by an Escape, an attack or the end of its time, roll its shards by hand: '+m[4]+'d'+m[5]+' slashing damage, +1d4 for each higher rank. Attacking the cage (AC '+m[1]+', Hardness '+m[2]+', '+m[3]+' Hit Points, +10 for each higher rank) and Dismissing it are not offered.']});
 });
}

/** Mist that shelters its target until that creature's next turn (Halcyon Mists). */
export function shelteringMistRows(sources,excluded,fingerprint,checkProgram){
 const said=/^<p>[^.]+\. A soothing mist gathers around the target, granting (\d)d(\d+) temporary Hit Points and ending one source of persistent acid, bleed, fire, poison, or void damage affecting it\. [^.]+\.<\/p>\s*<p>The mists linger around the target, making them @UUID\[[^\]]+\.Concealed\] until the beginning of their next turn, though this obvious concealment can't be used to Hide\.<\/p><hr \/><p><strong>Heightened \(\+1\)<\/strong> The temporary Hit Points increase by (\d)d(\d+)\.<\/p>\s*<p>@UUID\[[^\]]+\]<\/p>$/;
 return own(sources,excluded,'The mists linger around the target').map(s=>{
  const sys=s.system,m=said.exec(sys.description.value);
  if(!m||m[2]!==m[4]||sys.target.value!=='1 willing living creature'||sys.area||sys.defense||sys.duration.value||sys.heightening||Object.keys(sys.damage??{}).length)throw Error('Unread sheltering mist '+s.id);
  const profiles=allRanks(s,checkProgram,rank=>[
   {primitive:'vitality.temporary-hp',input:{recipient:'recipient',formula:Number(m[1])+(rank-sys.level.value)*Number(m[3])+'d'+m[2],duration:{value:1,unit:'round'}}},
   {primitive:'condition.apply',input:{recipient:'recipient',conditionId:'conditions:DmAIPqOBomZ7H95W',name:'Concealed',value:null,duration:{boundary:'start',owner:'recipient',turn:'next'}}}]);
  return row(s,fingerprint,{target:'ally',targetText:sys.target.value,profiles,directCondition:true,manualFollowups:['End one source of persistent acid, bleed, fire, poison or void damage on the target by hand.']});
 });
}

/** Project the single source-owned utility entry to shared native programs. */
export function compiledUtilityRows(entries,sources,fingerprint,checkProgram){
 return entries.flatMap(e=>{
  const effect=e.actions?.[0]?.effects?.[0];if(!['spell.vigor-recovery','spell.visible-teleport','spell.fixed-rune','spell.cancel-misfortune','spell.action-obligation','spell.renewable-shield','spell.weapon-end-turn-damage'].includes(effect?.type))return [];
  const s=sources.get(e.sourceId),sys=s.system,d=effect.data,manualFollowups=e.unresolvedClauses.filter(c=>c.startsWith('Not played: ')).map(c=>c.slice(12));
  if(effect.type==='spell.cancel-misfortune'){
   const profiles=allRanks(s,checkProgram,()=>[{primitive:'effect.next-attack-fortune',input:{recipient:'self',grant:'Misfortune Cancellation',expires:'cancel-on-use',durationRounds:d.rounds,immunityRounds:d.immunityRounds}}]);
   return [row(s,fingerprint,{target:'self',rangeFt:0,rangeText:'',targetText:sys.target.value,profiles,directCondition:true,manualFollowups})];
  }
  if(effect.type==='spell.weapon-end-turn-damage'){
   const profiles={};for(const {rank,perHit} of d.ranks){const steps=[{primitive:'effect.weapon-end-turn-damage',input:{recipient:'recipient',perHit,maximumHits:d.maximumHits,damageType:d.damageType,durationRounds:d.rounds,expires:'origin-turn-start'}}];checkProgram(steps,s.id,rank);profiles[String(rank)]=steps;}
   return [row(s,fingerprint,{rangeFt:d.rangeFt,rangeText:'touch',target:'ally',targetText:sys.target.value,profiles,directCondition:true,weaponChoice:'recipient-wielded-weapon',manualFollowups})];
  }
  if(effect.type==='spell.renewable-shield'){
   const profiles={};for(const {rank,hardness} of d.ranks){const steps=[{primitive:'effect.renewable-shield',input:{recipient:'recipient',hardness,acBonus:d.acBonus,hp:d.hp,hardnessBonus:d.hardnessBonus,bonusTypes:d.bonusTypes,rounds:d.rounds}}];checkProgram(steps,s.id,rank);profiles[String(rank)]=steps;}
   return [row(s,fingerprint,{target:'self',rangeFt:0,rangeText:'',targetText:sys.target.value,profiles,directCondition:true,manualFollowups})];
  }
  if(effect.type==='spell.action-obligation'){
   const profiles={};
   for(const {rank,formula} of d.ranks){const steps=[degreeSave('will'),...Object.entries(d.rounds).map(([degree,rounds])=>onDegree(degree,[{primitive:'effect.action-obligation',input:{recipient:'recipient',actions:d.actions,formula,damageType:d.damageType,nonlethal:d.nonlethal,rounds}}]))];checkProgram(steps,s.id,rank);profiles[String(rank)]=steps;}
   return [row(s,fingerprint,{rangeFt:d.rangeFt,target:'enemy',targetText:sys.target.value,profiles,directCondition:true,manualFollowups})];
  }
  if(effect.type==='spell.fixed-rune'){
   const profiles=allRanks(s,checkProgram,()=>[{primitive:'effect.weapon-property-rune',input:{recipient:'recipient',allowedRunes:[d.rune],potencyFloor:d.potencyFloor,metalTargetFormula:d.metalTargetFormula,durationRounds:d.rounds,expires:'origin-turn-start'}}]);
   return [row(s,fingerprint,{rangeFt:d.rangeFt,rangeText:'touch',target:'ally',targetText:sys.target.value,profiles,directCondition:true,weaponChoice:'recipient-wielded-weapon',manualFollowups})];
  }
  if(effect.type==='spell.visible-teleport'){
   const steps=[{primitive:'movement.teleport',input:{recipient:'recipient',rangeFt:d.rangeFt,visibility:d.visibility}}];checkProgram(steps,s.id,d.rank);
   return [row(s,fingerprint,{target:'self',targetText:sys.target.value,profiles:{[String(d.rank)]:steps},directCondition:true,destinationChoice:'visible-self-teleport',manualFollowups})];
  }
  const options=['none',...d.recoveryTypes],profiles={},targetRanks={};
  for(const {rank,formula} of d.ranks){
   const hp={primitive:'vitality.temporary-hp',input:{recipient:'recipient',formula,duration:{value:d.rounds,unit:'round'},immunityRounds:d.immunityRounds}};
   profiles[String(rank)]={alternatives:Object.fromEntries(options.map(type=>{
    const steps=[hp,...(type==='none'?[]:[{primitive:'effect.assisted-persistent-recovery',input:{recipient:'recipient',damageType:type}}])];
    checkProgram(steps,s.id,rank);return [type,steps];
   }))};targetRanks[String(rank)]=1;
  }
  return [row(s,fingerprint,{target:'ally',targetText:sys.target.value,profiles,targetRanks,castChoice:{alternatives:options.map(key=>({key,sourceLabel:key==='none'?'Temporary HP only':'Assist persistent '+key+' recovery'}))}})];
 });
}
