/** Source-owned target-trait DamageDice rules can add a separately typed packet. */
function conditionalDicePackets(sys,review,rank,requireThat){
 if(!review.conditionalDice)return [];
 requireThat(review.conditionalDice===true&&Array.isArray(sys.rules)&&sys.rules.length>0&&sys.rules.length<=4,'Missing reviewed conditional dice rules');
 return sys.rules.map(rule=>{
  const m=typeof rule.diceNumber==='string'&&/^\(@spell\.level\*([1-9])\)([+-][0-9]+)$/.exec(rule.diceNumber);
  const count=m?rank*Number(m[1])+Number(m[2]):rule.diceNumber;
  const pred=rule.predicate;
  requireThat(rule.key==='DamageDice'&&Object.keys(rule).every(k=>['key','damageType','diceNumber','dieSize','predicate','selector'].includes(k))&&rule.selector==='{item|_id}-damage'&&Number.isSafeInteger(count)&&count>0&&count<=100&&['d4','d6','d8','d10','d12'].includes(rule.dieSize)&&typeof rule.damageType==='string'&&Array.isArray(pred)&&pred.length===1&&typeof pred[0]==='string'&&['target:trait:holy','target:trait:unholy','target:trait:plant','target:trait:wood'].includes(pred[0]),'Unsupported conditional damage dice source');
  return {formula:count+rule.dieSize,type:rule.damageType,recipientTrait:pred[0].slice('target:trait:'.length)};
 });
}
export function groupedDamageProgram(review,sys,rank,check,requireThat,formulaParts,degrees){
 const branches=review.damageBranches,base=sys.level.value,interval=sys.heightening?.interval??(review.fixedPersistentOnly===true?1:undefined),source=sys.damage??{},height=sys.heightening?.damage??{};
 if(review.fixedPersistentOnly)requireThat(review.fixedPersistentOnly===true&&check.input.kind==='save'&&!sys.heightening&&!Object.keys(source).length&&Object.values(branches).every(b=>b===null||b.packets.length===0&&b.multiplier===1&&b.persistent?.length===1&&b.persistent.every(p=>p.incrementDice===0&&p.interval===1&&sys.description.value.includes('@Damage['+p.baseDice+'d'+p.die+'[persistent,'+p.type+']]'))),'Invalid fixed persistent-only source review');
 requireThat(Object.keys(branches).length===4&&degrees.every(d=>Object.hasOwn(branches,d))&&Number.isSafeInteger(interval)&&interval>0,'Invalid grouped attack review');
 const reviewedAttackSpeed=review.groupedTimedModifiers===true&&check.input.kind==='attack'&&sys.description.value.includes('status penalty to its Speeds for 1 round')&&Object.keys(source).length===1&&branches.criticalFailure===null&&branches.failure===null&&branches.criticalSuccess?.after?.length===1&&branches.criticalSuccess.after[0].input?.value===-10&&(!branches.success?.after?.length||branches.success.after.length===1&&branches.success.after[0].input?.value===-5);
 if(review.groupedTimedModifiers)requireThat(reviewedAttackSpeed||review.groupedTimedModifiers===true&&check.input.kind==='save'&&!check.input.basic&&sys.description.value.includes('until the end of your next turn')&&Object.keys(source).length>=1&&Object.values(branches).every(b=>b===null||b.after?.length===1&&b.after[0].primitive==='effect.check-modifier'&&b.packets.length===Object.keys(source).length),'Unsupported grouped timed modifier review');
 const material=review.materialDamage;
 if(material!==undefined)requireThat(material==='silver'&&Object.keys(source).length===1&&!review.conditionalDice&&Object.values(source).every(p=>p.category===null&&JSON.stringify(p.materials)===JSON.stringify([material])),'Unsupported homogeneous material source');
 const row=(id,category=null,multiplier=1)=>{
  const p=source[id];
  requireThat(p?.kinds.length===1&&p.kinds[0]==='damage'&&(p.category??null)===category&&!p.applyMod&&(!p.materials?.length||material&&category===null)&&Object.hasOwn(height,id),'Unsupported structured damage component');
  const steps=Math.floor((rank-base)/interval);
  // Structured flat persistent damage uses the same independent degree scaling as dice.
  if(category==='persistent'&&/^[1-9][0-9]{0,3}$/.test(p.formula)&&/^[0-9]{1,4}$/.test(height[id])){
   const value=(Number(p.formula)+steps*Number(height[id]))*multiplier;
   requireThat(Number.isSafeInteger(value)&&value>0&&value<=9999,'Unsupported flat persistent amount');
   return {formula:String(value),type:p.type};
  }
  const [n,die,flat]=formulaParts(p.formula),[dn,dd,df]=formulaParts(height[id]);
  requireThat(die===dd,'Mixed die scaling');
  const f=(flat+steps*df)*multiplier;
  return {formula:(n+steps*dn)*multiplier+'d'+die+(f?'+'+f:''),type:p.type};
 };
 const conditional=conditionalDicePackets(sys,review,rank,requireThat);
 requireThat(!conditional.length||check.input.kind==='attack','Conditional damage dice require an attack program');
 const table={};
 for(const d of degrees){
  const b=branches[d];
  if(b===null){table[d]=[];continue;}
  const terrain=b.terrain;
  const zone=terrain?{primitive:'effect.terrain-zone',input:{anchor:'target-space',difficult:false,duration:{boundary:'end',owner:'recipient',turn:'next'},damage:{formula:(terrain.baseDice+Math.floor((rank-base)/terrain.interval)*terrain.incrementDice)+'d'+terrain.die,type:terrain.type,trigger:'end-turn'}}}:undefined;
  if(terrain)requireThat(check.input.kind==='attack'&&sys.duration?.value==="until the end of the target's next turn"&&!sys.duration.sustained&&[terrain.baseDice,terrain.die,terrain.incrementDice,terrain.interval].every(Number.isSafeInteger)&&terrain.baseDice>0&&terrain.incrementDice>=0&&terrain.interval>0&&Object.keys(terrain).length===5,'Unsupported reviewed fixed terrain rider');
  requireThat(b&&Array.isArray(b.packets)&&(b.packets.length||b.persistent?.length&&b.multiplier===1||zone&&b.multiplier===1)&&new Set(b.packets).size===b.packets.length&&[.5,1,2].includes(b.multiplier),'Invalid degree packet selection');
  const persistent=(b.persistent??[]).map(p=>{
   if(Object.hasOwn(p,'baseFlat')){
    // Source-pinned arithmetic, not arbitrary evaluation of inline prose.
    requireThat(check.input.kind==='save'&&p.type==='bleed'&&p.baseFlat===1&&p.incrementFlat===2&&p.interval===2&&[1,2].includes(p.multiplier)&&Object.keys(p).length===5&&base===1&&interval===2&&sys.description.value.includes('@Damage[(2*ceil(@item.rank/2)-1)[bleed]]')&&sys.description.value.includes('persistent bleed damage increases by 2')&&p.multiplier===b.multiplier,'Unsupported inline flat persistent scaling');
    return {formula:String((p.baseFlat+Math.floor((rank-base)/p.interval)*p.incrementFlat)*p.multiplier),type:p.type};
   }
   if(p.sourceId){requireThat([.5,1,2].includes(p.multiplier),'Invalid structured persistent scaling');return {...row(p.sourceId,'persistent',p.multiplier===.5?1:p.multiplier),...(p.multiplier===.5?{persistentMultiplier:.5}:{})};}
   // A flat amount equal to the spell rank (Needle Darts' @item.level bleed).
   if(p.perRank!==undefined){requireThat(p.perRank===1&&Object.keys(p).length===2&&typeof p.type==='string','Invalid per-rank persistent amount');return {formula:String(rank),type:p.type};}
   requireThat([p.baseDice,p.die,p.incrementDice,p.interval].every(Number.isSafeInteger)&&p.baseDice>0&&p.incrementDice>=0&&p.interval>0,'Invalid persistent rank formula');
   return {formula:(p.baseDice+Math.floor((rank-base)/p.interval)*p.incrementDice)+'d'+p.die,type:p.type};
  });
  const before=b.before??[],link=b.persistentLifetime,after=b.after??[];
  requireThat(Array.isArray(before)&&(link?before.length===1&&before[0].primitive==='condition.apply'&&before[0].result==='condition-grant'&&before[0].input?.conditionId===link.conditionId&&before[0].input?.name===link.name&&link.kind==='prior-condition'&&persistent.length&&before[0].input?.duration&&!after.length:!before.length),'Invalid prior condition lifetime review');
  requireThat(Array.isArray(after)&&after.every((leaf,i)=>reviewedAttackSpeed&&leaf.primitive==='effect.check-modifier'&&!link&&!persistent.length&&after.length===1&&leaf.input?.recipient==='recipient'&&leaf.input.selector==='all Speeds'&&leaf.input.type==='status'&&[-5,-10].includes(leaf.input.value)&&JSON.stringify(leaf.input.duration)===JSON.stringify({value:1,unit:'round'})||review.groupedTimedModifiers===true&&leaf.primitive==='effect.check-modifier'&&check.input.kind==='save'&&!link&&!persistent.length&&after.length===1&&leaf.input?.recipient==='recipient'&&leaf.input.selector==='all Speeds'&&leaf.input.type==='circumstance'&&[-5,-10].includes(leaf.input.value)&&JSON.stringify(leaf.input.duration)===JSON.stringify({boundary:'end',owner:'origin',turn:'next'})||leaf.primitive==='condition.apply'&&(leaf.using==='persistent-grant'&&leaf.input?.lifetimeBinding?.kind==='prior-persistent'&&persistent.some(p=>p.type===leaf.input.lifetimeBinding.damageType)||!leaf.using&&(leaf.input?.duration||review.manualConditionRemoval===true&&leaf.input?.duration===null&&leaf.input?.interactRecovery==='self'||['Frightened','Stunned','Prone','Sickened','Fatigued','Drained','Doomed'].includes(leaf.input?.name))||i>0&&leaf.using&&['effective-condition','prior-condition'].includes(leaf.input?.lifetimeBinding?.kind)&&!leaf.input.duration&&after.slice(0,i).some(parent=>parent.primitive==='condition.apply'&&parent.result===leaf.using&&parent.input?.recipient===leaf.input.recipient&&parent.input?.conditionId===leaf.input.lifetimeBinding.conditionId&&parent.input?.name===leaf.input.lifetimeBinding.name))),'Invalid grouped lifetime rider');
  if(zone&&!b.packets.length&&!persistent.length){requireThat(!before.length&&!after.length&&!link,'Unsupported terrain-only branch');table[d]=[zone];continue;}
  table[d]=[...(zone?[zone]:[]),...before,{primitive:'damage.combat-application',...(link?{using:'condition-grant'}:{}),...(after.some(leaf=>leaf.using)?{result:'persistent-grant'}:{}),input:{recipient:'recipient',packets:[...b.packets.map(id=>row(id)),...(b.packets.length?conditional:[])],multiplier:b.multiplier,rounding:'whole-roll',...(material?{materials:[material]}:{}),...(persistent.length?{persistent}:{}),...(link?{lifetimeBinding:link}:{})}},...after];
 }
 return [check,{primitive:'composition.branch',input:{on:check.result,branches:table}}];
}

/** A reviewed numeric receipt can include a condition's actual vitality loss.
 * The save branch, condition identity and expiry are source data. */
export function receiptHpProgram(grant,save,formula,type,requireThat){
 const {conditionByDegree,...hp}=grant;
 requireThat(['prior-capped-damage','prior-hp-lost','prior-damage'].includes(hp.valueBinding)&&Object.hasOwn(hp,'duration')&&(Object.keys(hp).length===2||Object.keys(hp).length===3&&hp.multiplier===.5),'Invalid receipt-based HP grant');
 requireThat(conditionByDegree?save.basic===false&&Object.keys(conditionByDegree).length>0&&Object.entries(conditionByDegree).every(([d,c])=>['criticalFailure','failure','success'].includes(d)&&c&&Object.keys(c).length===3&&typeof c.conditionId==='string'&&typeof c.name==='string'&&Number.isSafeInteger(c.value)&&c.value>0)&&hp.valueBinding==='prior-hp-lost':save.basic===true,'Invalid condition receipt review');
 return [{primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic:save.statistic,actor:'recipient',basic:save.basic}},{primitive:'composition.branch',input:{on:'save-degree',branches:Object.fromEntries([['criticalFailure',2],['failure',1],['success',.5],['criticalSuccess',0]].map(([degree,multiplier])=>{
  const c=conditionByDegree?.[degree];
  return [degree,multiplier?[{primitive:'damage.combat-application',result:'settled',input:{recipient:'recipient',packets:[{formula,type}],multiplier,rounding:'whole-roll'}},...(c?[{primitive:'condition.apply',using:'settled',result:'combined-loss',input:{recipient:'recipient',...c,valueBinding:'prior-hp-lost'}}]:[]),{primitive:'vitality.temporary-hp',using:c?'combined-loss':'settled',input:{recipient:'origin',...hp,...(c?{valueBinding:'prior-total-hp-lost'}:{})}}]:[]];
 }))}}];
}

/** Compile fixed damage defenses from the exact linked Foundry effect.
 * A rank expression is a bounded source formula, not runtime code. */
export function linkedDefenseProgram(sys,effect,rank,requireThat){
 const d=effect?.system.duration,rules=effect?.system.rules;
 requireThat(d&&!d.sustained&&d.expiry==='turn-start'&&['rounds','minutes'].includes(d.unit)&&Number.isSafeInteger(d.value)&&d.value>0&&Array.isArray(rules)&&rules.length>0,'Unsupported defense effect lifetime');
 const unit=d.unit==='rounds'?'round':'minute';
 requireThat(sys.duration?.value===d.value+' '+unit+(d.value===1?'':'s')||d.unit==='rounds'&&d.value===1&&sys.duration?.value==='until the start of your next turn','Defense duration mismatch');
 const defenses=rules.flatMap(rule=>{
  requireThat(['Resistance','Weakness'].includes(rule.key)&&Object.keys(rule).every(k=>['key','type','value'].includes(k)),'Unsupported contextual defense rule');
  const m=typeof rule.value==='string'&&/^@item\.level(?:\s*\*\s*([1-9]))?$/.exec(rule.value);
  const f=typeof rule.value==='string'&&/^([1-9])\s*\*\s*floor\(@item\.level\/([2-9])\)$/.exec(rule.value);
  const value=m?rank*Number(m[1]??1):f?Number(f[1])*Math.floor(rank/Number(f[2])):rule.value;
  const types=Array.isArray(rule.type)?rule.type:[rule.type];
  requireThat(Number.isSafeInteger(value)&&value>0&&types.length>0,'Unsupported defense amount or types');
  return types.map(damageType=>({defense:rule.key==='Resistance'?'resistance':'weakness',damageType,value}));
 });
 return [{primitive:'effect.damage-defense',input:{recipient:'recipient',defenses,duration:{value:d.value,unit}}}];
}
/** "The target loses the dying condition": one reviewed recipient, no roll. */
export function stabilizeProgramRow(s,review,{cantrip,focus,traits,cost,rangeFt,attack,baseRank},requireThat,checkProgram){
 const sys=s.system;
 requireThat(review.target==='ally'&&sys.target.value==='1 dying creature'&&rangeFt>0&&sys.range.value===rangeFt+' feet'&&!attack&&!sys.defense&&!sys.area&&!sys.requirements&&!Object.keys(sys.damage??{}).length&&!sys.heightening&&[1,2,3].includes(cost)&&!sys.duration?.value&&!Object.keys(sys.overlays??{}).length&&!review.dependencies?.length,'Unsupported stabilize source');
 const profiles={};
 for(let rank=baseRank;rank<=10;rank++){const steps=[{primitive:'vitality.stabilize',input:{recipient:'recipient'}}];checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;}
 return {sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank:cantrip?0:baseRank,cost,rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles};
}
/** A reviewed attached light emitter: fixed radii by rank from the published
 * heightened entry, lifetime and per-caster cap from the source text. */
export function illuminationProgramRow(s,review,{cantrip,focus,traits,cost,rangeFt,attack,baseRank},requireThat,checkProgram){
 const sys=s.system,text=(sys.description?.value??'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
 const base=/sheds bright light in a (\d+)-foot radius \(and dim light for the next \1 feet\)/.exec(text),high=/Heightened \((\d+)(?:st|nd|rd|th)\) The orb sheds light in a (\d+)-foot radius \(and dim light for the next \2 feet\)/.exec(text),cap=/already have (four|\d+) light spells active/i.exec(text);
 requireThat(review.target==='ally'&&cantrip&&!focus&&sys.target.value===''&&rangeFt>0&&sys.range.value===rangeFt+' feet'&&!attack&&!sys.defense&&!sys.area&&!sys.requirements&&!Object.keys(sys.damage??{}).length&&cost===2&&
  sys.duration?.value==='until your next daily preparations'&&!sys.duration.sustained&&/attach the light to the creature/.test(text)&&base&&high&&cap&&!Object.keys(sys.overlays??{}).length&&!review.dependencies?.length,'Unsupported illumination source');
 const max=cap[1]==='four'?4:Number(cap[1]),from=Number(high[1]),profiles={};
 for(let rank=1;rank<=10;rank++){
  const r=Number(rank>=from?high[2]:base[1]);
  const steps=[{primitive:'effect.illumination',input:{recipient:'recipient',brightRadiusFt:r,dimRadiusFt:2*r,magical:true,lifetime:'until-daily-preparations',maxActivePerOrigin:max}}];
  checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
 }
 return {sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank:cantrip?0:baseRank,cost,rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles};
}
/** A one-use armed check bonus with temporary immunity, from the published
 * text: bonus value and type, the until-your-next-turn lifetime, immunity hours. */
export function armedCheckBonusProgramRow(s,review,{cantrip,focus,traits,cost,rangeFt,attack,baseRank},requireThat,checkProgram){
 const sys=s.system,text=(sys.description?.value??'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
 const bonus=/granting the target a \+(\d+) (status) bonus to one attack roll, Perception check, saving throw, or skill check the target attempts before the duration ends/.exec(text),immune=/temporarily immune for (\d+) hours?/.exec(text);
 requireThat(review.target==='ally'&&review.armedBonus===s.name&&cantrip&&!focus&&sys.target.value==='1 creature'&&rangeFt>0&&!attack&&!sys.defense&&!sys.area&&!sys.requirements&&!Object.keys(sys.damage??{}).length&&cost===1&&
  sys.duration?.value==='until the start of your next turn'&&!sys.duration.sustained&&/If the target uses the bonus, the spell ends/.test(text)&&bonus&&immune&&!Object.keys(sys.overlays??{}).length&&!review.dependencies?.length,'Unsupported armed bonus source');
 const profiles={};
 for(let rank=1;rank<=10;rank++){
  const steps=[{primitive:'effect.armed-check-bonus',input:{recipient:'recipient',grant:review.armedBonus,value:Number(bonus[1]),bonusType:bonus[2],expires:'origin-next-turn-start',immunityRounds:Number(immune[1])*600}}];
  checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
 }
 return {sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank:cantrip?0:baseRank,cost,rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles};
}

/** Reviewed riders on an ordinary shared area save program. A rank-scaled
 * inline persistent rider (`@Damage[(@item.level)[type]]`) is carried by each
 * recipient's shared damage leaf on the reviewed degrees with the reviewed
 * multiplier; `living` wraps the save so only living recipients are affected. */
export function areaRiders(review,sys,rank,requireThat,steps){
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
export function fixedGroundAreaRow(s,review,checkProgram,requireThat){
 const sys=s.system,traits=sys.traits.value,cantrip=traits.includes('cantrip'),focus=traits.includes('focus'),attack=traits.includes('attack'),baseRank=sys.level.value,cost=Number(sys.time.value),rangeFt=Number.parseInt(sys.range.value);
   const a=sys.area,t=review.areaTerrain,minutes=/^([1-9][0-9]*) minute(?:s)?$/.exec(sys.duration?.value??''),rounds=minutes?Number(minutes[1])*10:0;
   requireThat(review.target==='area'&&a?.type==='burst'&&!a.details&&Number.isSafeInteger(a.value)&&a.value>0&&rangeFt>0&&sys.range.value===rangeFt+' feet'&&sys.target.value===''&&[1,2,3].includes(cost)&&!attack&&!sys.defense&&!sys.duration.sustained&&rounds>0&&rounds<=600&&!sys.requirements&&!sys.counteraction&&!Object.keys(sys.damage??{}).length&&!sys.heightening&&!Object.keys(sys.overlays??{}).length&&!sys.rules.length&&t.difficult===true&&Object.keys(t).length===1,'Unsupported fixed ground terrain source');
   const steps=[{primitive:'effect.terrain-zone',input:{anchor:'cast-area',difficult:true,duration:{value:rounds,unit:'round'}}}],profiles={};
   for(let rank=baseRank;rank<=10;rank++){checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;}
   return {sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank,cost,rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,area:{type:a.type,value:a.value},areaTerrain:true};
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
export { weaponRuneProgramRow } from './primitive-spell-weapon-runes.mjs';
