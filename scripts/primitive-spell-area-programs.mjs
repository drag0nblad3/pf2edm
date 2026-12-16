const degrees=['criticalFailure','failure','success','criticalSuccess'];
export function sharedSaveSteps(formula,type,statistic,riders,basic,requireThat){
 if(riders)requireThat(Object.keys(riders).length===4&&degrees.every(d=>Array.isArray(riders[d])&&riders[d].every(leaf=>['condition.apply','movement.forced','effect.check-modifier'].includes(leaf.primitive))),'Invalid shared-save riders');
 return [{primitive:'check.roll',result:'shared-amount',input:{kind:'amount',actor:'origin',formula,rollPolicy:'shared-action'}},{primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic,actor:'recipient',basic}},{primitive:'composition.branch',input:{on:'save-degree',branches:Object.fromEntries([['criticalFailure',2],['failure',1],['success',.5],['criticalSuccess',0]].map(([d,m])=>[d,[...(m?[{primitive:'damage.combat-application',using:'shared-amount',input:{recipient:'recipient',type,multiplier:m,valueBinding:'prior-shared-roll'}}]:[]),...(riders?.[d]??[])]]))}}];
}

/** Reviewed riders on an ordinary shared area save program. A rank-scaled
 * inline persistent rider (`@Damage[(@item.level)[type]]`) is carried by each
 * recipient's shared damage leaf on the reviewed degrees with the reviewed
 * multiplier; `living` wraps the save so only living recipients are affected. */
/** A reviewed trait disjunction on a shared persistent packet; no extra roll. */
function traitPersistentRiders(review,sys,rank,requireThat,steps){
 const rider=review.areaTraitPersistent;
 if(!rider)return steps;
 const prose=String(sys.description.value),traits=rider.traits;
 requireThat(!review.persistentRider&&!review.areaFlatPersistent&&!review.fixedAreaPersistent&&Array.isArray(traits)&&traits.length>=1&&traits.length<=8&&traits.every(t=>typeof t==='string'&&/^[a-z][a-z0-9-]*$/.test(t))&&new Set(traits).size===traits.length&&
 (traits.every(t=>prose.includes(t+' trait'))||prose.includes(traits.slice(0,-1).join(', ')+', or '+traits.at(-1)+' trait'))&&['poison','spirit'].includes(rider.type)&&rider.branches&&Object.keys(rider.branches).length>0&&Object.keys(rider.branches).every(d=>['success','failure','criticalFailure'].includes(d)),'Unreviewed trait-dependent persistent rider');
 const [amount,save,table]=steps,branches={...table.input.branches};
 for(const [degree,rule] of Object.entries(rider.branches)){
  let formula;
  if(rule.formula!==undefined){
   requireThat(typeof rule.formula==='string'&&/^(?:[1-9][0-9]{0,3}|[1-9][0-9]{0,2}d(?:4|6|8|10|12))$/.test(rule.formula)&&prose.includes('@Damage['+rule.formula+'[persistent,'+rider.type+']]'),'Uncorroborated fixed persistent amount');
   formula=rule.formula;
  }else{
   requireThat([4,6,8,10,12].includes(rule.rankDie)&&[1,2].includes(rule.multiplier)&&prose.includes('@Damage[(@item.level)d'+rule.rankDie+'[persistent,'+rider.type+']]')&&(rule.multiplier===1||degree==='criticalFailure'&&prose.includes('double persistent damage')),'Uncorroborated ranked persistent amount');
   formula=rank*rule.multiplier+'d'+rule.rankDie;
  }
  const linked=rule.condition;
  if(linked)requireThat(linked.name==='Sickened'&&linked.conditionId==='conditions:fesd1n5eVhpCSS18'&&[1,2,3].includes(linked.value)&&prose.includes('Sickened '+linked.value)&&prose.includes('as long as it takes this persistent damage'),'Unsupported persistent-linked condition review');
  branches[degree]=branches[degree].flatMap(leaf=>leaf.using==='shared-amount'?[{...leaf,...(linked?{result:'persistent-grant'}:{}),input:{...leaf.input,persistent:[{formula,type:rider.type,recipientAnyTraits:traits}]}},...(linked?[{primitive:'condition.apply',using:'persistent-grant',input:{recipient:'recipient',...linked,lifetimeBinding:{kind:'prior-persistent',damageType:rider.type}}}]:[])]:[leaf]);
 }
 return [amount,save,{...table,input:{...table.input,branches}}];
}

/** Source-reviewed, rank-scaled weakness after a shared save damage packet. */
function areaWeaknessRiders(review,sys,rank,requireThat,steps){
 const w=review.areaSaveWeakness;if(!w)return steps;
 const prose=String(sys.description.value);
 requireThat(Object.keys(w).length===2&&w.type==='fire'&&w.base===3&&sys.level.value===w.base&&sys.defense?.save?.basic===false&&prose.includes('weakness to fire 3 until the start of its next turn')&&prose.includes('weakness to fire 3 for 1 minute')&&prose.includes('weakness to fire increases by 1')&&sys.heightening?.interval===1,'Unsupported reviewed area weakness');
 const [roll,save,table]=steps,branches={...table.input.branches};
 for(const d of ['success','failure','criticalFailure'])branches[d]=[...branches[d],{primitive:'effect.damage-defense',input:{recipient:'recipient',defenses:[{defense:'weakness',damageType:w.type,value:w.base+rank-sys.level.value}],duration:d==='success'?{boundary:'start',owner:'recipient',turn:'next'}:{value:1,unit:'minute'}}}];
 return [roll,save,{...table,input:{...table.input,branches}}];
}
export function areaRiders(review,sys,rank,requireThat,steps){
 steps=areaWeaknessRiders(review,sys,rank,requireThat,steps);
 steps=traitPersistentRiders(review,sys,rank,requireThat,steps);
 if(review.areaBreathingOnly){
  requireThat(review.areaBreathingOnly===true&&!review.areaLivingOnly&&!review.areaUndeadOnly&&!review.areaTraitPersistent&&!review.persistentRider&&!review.areaFlatPersistent&&!review.fixedAreaPersistent&&sys.defense?.save?.basic===true&&sys.description.value.includes("A creature that doesn't breathe is immune to this effect."),'Unsupported breathing-only area review');
  return [steps[0],{primitive:'composition.branch',input:{when:{recipient:{trait:'breathes'}},then:steps.slice(1)}}];
 }
 if(review.areaLivingOnly){
  requireThat(review.areaLivingOnly===true&&!review.areaUndeadOnly&&!review.persistentRider&&!review.areaFlatPersistent&&!review.fixedAreaPersistent&&/\b(?:all living creatures|Each living creature) in the area\b/.test(sys.description.value)&&sys.defense?.save?.basic===true,'Unsupported living-only area review');
  return [steps[0],{primitive:'composition.branch',input:{when:{recipient:{trait:'living'}},then:steps.slice(1)}}];
 }
 if(review.areaUndeadOnly){
  requireThat(review.areaUndeadOnly===true&&sys.defense?.save?.basic===true&&sys.description.value.includes('Each undead creature in the area takes')&&Object.values(sys.damage??{}).length===1&&Object.values(sys.damage)[0].type==='vitality'&&!review.saveBranches&&!review.persistentRider&&!review.areaFlatPersistent,'Unsupported undead-only area review');
  return [steps[0],{primitive:'composition.branch',input:{when:{recipient:{trait:'undead-trait'}},then:steps.slice(1)}}];
 }
 const id=review.areaFlatPersistent;
 if(id!==undefined){
  const p=sys.damage?.[id],h=sys.heightening,inc=h?.damage?.[id],integer=s=>typeof s==='string'&&/^[1-9][0-9]{0,3}$/.test(s);
  requireThat(typeof id==='string'&&!review.persistentRider&&sys.defense?.save?.basic===true&&Object.keys(sys.damage??{}).length===2&&p?.category==='persistent'&&p.type==='bleed'&&p.kinds?.length===1&&p.kinds[0]==='damage'&&!p.applyMod&&!p.materials?.length&&integer(p.formula)&&integer(inc)&&Number.isSafeInteger(h.interval)&&h.interval>0,'Unsupported structured flat persistent area damage');
  const amount=Number(p.formula)+Math.floor((rank-sys.level.value)/h.interval)*Number(inc);
  const [roll,save,table]=steps,branches=Object.fromEntries(Object.entries(table.input.branches).map(([degree,leaves])=>[degree,leaves.map(leaf=>{
   if(leaf.using!=='shared-amount')return leaf;
   const value=Math.max(1,Math.floor(amount*leaf.input.multiplier));
   return {...leaf,input:{...leaf.input,persistent:[{formula:String(value),type:p.type}]}};
  })]));
  return [roll,save,{...table,input:{...table.input,branches}}];
 }
 const fixed=review.fixedAreaPersistent;
 if(fixed){
  const prose=String(sys.description.value);
  requireThat(review.legacy===true&&fixed.type==='bleed'&&fixed.failure===1&&fixed.criticalFailure===2&&Object.keys(fixed).length===3&&sys.defense?.save?.basic===false&&prose.includes('1 persistent bleed')&&prose.includes('2 persistent bleed damage')&&Object.keys(sys.damage??{}).length===1,'Unsupported fixed area persistent rider');
  const [amount,save,table]=steps,branches={...table.input.branches};
  for(const degree of ['failure','criticalFailure'])branches[degree]=branches[degree].map(leaf=>leaf.using==='shared-amount'?{...leaf,input:{...leaf.input,persistent:[{formula:String(fixed[degree]),type:fixed.type}]}}:leaf);
  return [amount,save,{...table,input:{...table.input,branches}}];
 }
 const rider=review.persistentRider;
 if(!rider)return steps;
 const text=String(sys.description?.value??'');
 const stepped=rider.base!==undefined||rider.interval!==undefined;
 const formula=stepped&&Number.isSafeInteger(rider.base)&&rider.base>0&&Number.isSafeInteger(rider.interval)&&rider.interval>0&&rider.interval===sys.heightening?.interval&&sys.level.value===1&&text.includes('@Damage[('+rider.base+'+floor((@item.rank -1)/'+rider.interval+'))[persistent,'+rider.type+']]')?rider.base+Math.floor((rank-sys.level.value)/rider.interval):undefined;
 requireThat(['bleed','fire','acid','cold','electricity','poison','void','mental'].includes(rider.type)&&(stepped?formula!==undefined:text.includes('@Damage[(@item.level)['+rider.type+']]'))&&
  rider.degrees&&Object.keys(rider.degrees).every(d=>['failure','criticalFailure'].includes(d))&&Object.values(rider.degrees).every(m=>[1,2].includes(m))&&
  (!rider.living||/\bto living creatures\b/.test(text)&&/\bEach living creature\b/.test(text)),'Unsupported area persistent rider');
 const [amount,save,table]=steps,branches={...table.input.branches};
 for(const [d,m] of Object.entries(rider.degrees))branches[d]=branches[d].map(leaf=>leaf.using==='shared-amount'?{...leaf,input:{...leaf.input,persistent:[{formula:String((stepped?formula:rank)*m),type:rider.type}]}}:leaf);
 const out=[save,{...table,input:{...table.input,branches}}];
 return rider.living?[amount,{primitive:'composition.branch',input:{when:{recipient:{trait:'living'}},then:out}}]:[amount,...out];
}

/** Exact reviewed fixed ground area: no recipient check or per-target fanout. */
export function fixedGroundAreaRow(s,review,checkProgram,requireThat,saveProgram){
 const sys=s.system,traits=sys.traits.value,cantrip=traits.includes('cantrip'),focus=traits.includes('focus'),attack=traits.includes('attack'),baseRank=sys.level.value,cost=Number(sys.time.value),rangeFt=Number.parseInt(sys.range.value);
   const a=sys.area,t=review.areaTerrain,lifetime=/^([1-9][0-9]*) (minute|round)s?$/.exec(sys.duration?.value??''),rounds=lifetime?Number(lifetime[1])*(lifetime[2]==='minute'?10:1):0;
   const initial=t.initialConditions===true,delayed=t.delayedSaves===true,manual=t.manualSaves===true,partial=initial||delayed||manual,lastRank=review.lastRank??10,save=sys.defense?.save;
   requireThat(!partial||Number(initial)+Number(delayed)+Number(manual)===1&&save?.basic===false&&['fortitude','reflex','will'].includes(save.statistic)&&review.manualFollowups?.length&&Number.isSafeInteger(lastRank)&&lastRank>=baseRank&&lastRank<=10&&(!sys.heightening||sys.heightening.type==='fixed'&&Object.keys(sys.heightening.levels).every(rank=>Number(rank)>lastRank)||sys.heightening.type==='interval'&&baseRank+sys.heightening.interval>lastRank),'Unsupported ground save timing or heightening');
   requireThat(!initial||sys.description.value.includes('When the spell is cast and at the beginning of each round')&&Object.values(review.saveBranches??{}).flat().every(leaf=>leaf.primitive==='condition.apply'&&leaf.input?.duration?.unit==='round'),'Unsupported initial ground conditions');
   requireThat(!delayed||/Each round that a creature starts its turn in the area|enters the sand or starts its turn in the sand|Each time a creature in the web begins to use a move action or enters the web/.test(sys.description.value)&&!review.saveBranches,'Unsupported delayed ground save');
   requireThat(!manual||/(?:Ground in the area is|The area becomes) difficult terrain\./.test(sys.description.value)&&/(?:Each creature|Creatures) in the area when (?:the spell is cast|you Cast this Spell)(?:, or that enters the area,)? must attempt a (?:Will|Reflex|Fortitude) sav(?:e|ing throw)/i.test(sys.description.value)&&!review.saveBranches,'Unsupported manual ground save');
   requireThat(review.target==='area'&&a?.type==='burst'&&!a.details&&Number.isSafeInteger(a.value)&&a.value>0&&rangeFt>0&&sys.range.value===rangeFt+' feet'&&sys.target.value===''&&[1,2,3].includes(cost)&&!attack&&(!sys.defense||partial)&&!sys.duration.sustained&&rounds>0&&rounds<=600&&!sys.requirements&&!sys.counteraction&&!Object.keys(sys.damage??{}).length&&(!sys.heightening||partial)&&!Object.keys(sys.overlays??{}).length&&!sys.rules.length&&t.difficult===true&&Object.keys(t).length===(partial?2:1),'Unsupported fixed ground terrain source');
   const steps=[{primitive:'effect.terrain-zone',input:{anchor:'cast-area',difficult:true,duration:{value:rounds,unit:'round'}}}],profiles={};
   if(initial)steps.push(...saveProgram(save,review.saveBranches));
   for(let rank=baseRank;rank<=lastRank;rank++){checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;}
   return {sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank,cost,rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,area:{type:a.type,value:a.value},areaTerrain:true,...(initial?{areaConditionOnly:true}:{}),...(delayed?{delayedAreaSaves:true}:{}),...(manual?{manualAreaSaves:true}:{}),...(review.manualFollowups?{manualFollowups:review.manualFollowups}:{})};
}
/** Self-only fortune on the next attack roll this turn with temporary
 * immunity, from the published text and duration. */
export function nextAttackFortuneProgramRow(s,review,{cantrip,focus,traits,cost,rangeFt,attack,baseRank},requireThat,checkProgram){
 const sys=s.system,text=(sys.description?.value??'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
 const immune=/temporarily immune to .{1,40}? for (\d+) minutes/.exec(text);
 requireThat(review.target==='self'&&review.nextAttackFortune===s.name&&!cantrip&&!focus&&traits.includes('fortune')&&sys.target.value===''&&sys.range.value===''&&!attack&&!sys.defense&&!sys.area&&!sys.requirements&&!Object.keys(sys.damage??{}).length&&cost===1&&
  sys.duration?.value==='until the end of your turn'&&!sys.duration.sustained&&/The next time you make an attack roll before the end of your turn, roll it twice and use the better result/.test(text)&&immune&&!Object.keys(sys.overlays??{}).length&&!review.dependencies?.length,'Unsupported next-attack fortune source');
 const profiles={};
 for(let rank=baseRank;rank<=10;rank++){
  const steps=[{primitive:'effect.next-attack-fortune',input:{recipient:'self',grant:review.nextAttackFortune,expires:'origin-turn-end',immunityRounds:Number(immune[1])*10}}];
  checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
 }
 return {sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank,cost,rangeFt:0,rangeText:'',cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles};
}
/** A slippery surface over 4 contiguous squares (cast as a 5-foot burst at a
 * grid corner): creatures on it save or fall prone, and moving onto it with a
 * move action needs Balance (temporaryBattlefieldTerrain balance policy).
 * Only the area choice is compiled; the object target choice is a follow-up. */
export function balanceSurfaceAreaRow(s,review,checkProgram,requireThat){
 const sys=s.system,traits=sys.traits.value,baseRank=sys.level.value,cost=Number(sys.time.value),rangeFt=Number.parseInt(sys.range.value);
 const text=(sys.description?.value??'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' '),minutes=/^([1-9][0-9]*) minutes?$/.exec(sys.duration?.value??'');
 requireThat(review.target==='area'&&review.balanceSurface===true&&!sys.area&&sys.range.value===rangeFt+' feet'&&rangeFt>0&&[1,2,3].includes(cost)&&!traits.includes('attack')&&!traits.includes('cantrip')&&minutes&&!sys.duration.sustained&&
  sys.defense?.save?.statistic==='reflex'&&sys.defense.save.basic===false&&/\[4 contiguous @Template\[square\|distance:5\]\{5-foot squares\}\]/.test(sys.description.value)&&
  /Each creature standing on the greasy surface must succeed at a Reflex save or an Acrobatics check against your spell DC or fall Prone/.test(text.replace(/@UUID\[[^\]]+\]/g,'Prone').replace(/Prone\s+Prone/,'Prone'))&&
  /Creatures using an action to move onto the greasy surface during the spell's duration must attempt either a Reflex save or an Acrobatics check to/.test(text)&&/A creature that Steps or Crawls doesn't have to attempt a check or save/.test(text)&&
  !sys.heightening&&!Object.keys(sys.damage??{}).length&&!sys.requirements&&review.manualFollowups?.length,'Unsupported balance surface source');
 const prone={primitive:'condition.apply',input:{recipient:'recipient',conditionId:'conditions:j91X7x0XSomq8d60',name:'Prone',value:null}};
 const steps=[{primitive:'effect.terrain-zone',input:{anchor:'cast-area',difficult:false,duration:{value:Number(minutes[1])*10,unit:'round'},balance:{statistic:'reflex',alternativeSkill:'acrobatics'}}},
  {primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic:'reflex',actor:'recipient',alternativeSkill:'acrobatics'}},
  {primitive:'composition.branch',input:{on:'save-degree',branches:{criticalFailure:[prone],failure:[prone],success:[],criticalSuccess:[]}}}],profiles={};
 for(let rank=baseRank;rank<=10;rank++){checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;}
 return {sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank,cost,rangeFt,cantrip:false,focus:false,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target?.value??'',profiles,area:{type:'burst',value:5},contiguousSquares:4,areaTerrain:true,areaTerrainDamage:true,manualFollowups:review.manualFollowups};
}
