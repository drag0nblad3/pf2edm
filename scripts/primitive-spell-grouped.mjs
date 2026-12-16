/** Source-owned target-trait DamageDice rules can add a separately typed packet. */
function conditionalDicePackets(sys,review,rank,requireThat){
 if(!review.conditionalDice)return [];
 requireThat(review.conditionalDice===true&&Array.isArray(sys.rules)&&sys.rules.length>0&&sys.rules.length<=4,'Missing reviewed conditional dice rules');
 return sys.rules.map(rule=>{
  const m=typeof rule.diceNumber==='string'&&/^\(@spell\.level\*([1-9])\)([+-][0-9]+)$/.exec(rule.diceNumber);
  const undead=review.sourceId==='spells:9Ga1AOQdHKYXUY4O'&&rule.diceNumber==='@spell.rank'&&rule.damageType==='vitality'&&rule.dieSize==='d4'&&JSON.stringify(rule.predicate)===JSON.stringify(['target:negative-healing'])&&sys.description.value.includes('if the target is undead')&&sys.description.value.includes('The vitality damage increases by 1d4');
  const count=undead?rank:m?rank*Number(m[1])+Number(m[2]):rule.diceNumber;
  const pred=rule.predicate;
  requireThat(rule.key==='DamageDice'&&Object.keys(rule).every(k=>['key','damageType','diceNumber','dieSize','predicate','selector'].includes(k))&&rule.selector==='{item|_id}-damage'&&Number.isSafeInteger(count)&&count>0&&count<=100&&['d4','d6','d8','d10','d12'].includes(rule.dieSize)&&typeof rule.damageType==='string'&&Array.isArray(pred)&&pred.length===1&&typeof pred[0]==='string'&&(undead||['target:trait:holy','target:trait:unholy','target:trait:plant','target:trait:wood'].includes(pred[0])),'Unsupported conditional damage dice source');
  return {formula:count+rule.dieSize,type:rule.damageType,recipientTrait:undead?'undead':pred[0].slice('target:trait:'.length)};
 });
}
export function groupedDamageProgram(review,sys,rank,check,requireThat,formulaParts,degrees){
 const branches=review.damageBranches,base=sys.level.value,interval=sys.heightening?.interval??(review.fixedPersistentOnly===true?1:undefined),source=sys.damage??{},height=sys.heightening?.damage??{};
 if(review.fixedPersistentOnly)requireThat(review.fixedPersistentOnly===true&&check.input.kind==='save'&&!sys.heightening&&!Object.keys(source).length&&Object.values(branches).every(b=>b===null||b.packets.length===0&&b.multiplier===1&&b.persistent?.length===1&&b.persistent.every(p=>p.incrementDice===0&&p.interval===1&&sys.description.value.includes('@Damage['+p.baseDice+'d'+p.die+'[persistent,'+p.type+']]'))),'Invalid fixed persistent-only source review');
 requireThat(Object.keys(branches).length===4&&degrees.every(d=>Object.hasOwn(branches,d))&&Number.isSafeInteger(interval)&&interval>0,'Invalid grouped attack review');
 const reviewedIcicleSpeed=review.groupedTimedModifiers===true&&review.sourceId==='spells:9Ga1AOQdHKYXUY4O'&&review.legacy===true&&check.input.kind==='attack'&&sys.description.value.includes('–10-foot circumstance penalty to its Speeds for 1 round')&&Object.values(source).map(p=>p.type).sort().join(',')==='cold,piercing'&&branches.criticalFailure===null&&branches.failure===null&&branches.success?.multiplier===1&&branches.criticalSuccess?.multiplier===2&&!branches.success?.after?.length&&branches.criticalSuccess?.after?.length===1;
 const reviewedAttackSpeed=review.groupedTimedModifiers===true&&review.legacy===true&&check.input.kind==='attack'&&sys.description.value.includes('–10-foot status penalty to its Speeds for 1 round')&&Object.keys(source).length===1&&Object.values(source)[0].type==='cold'&&branches.criticalFailure===null&&branches.failure===null&&branches.success?.multiplier===1&&branches.criticalSuccess?.multiplier===2&&branches.criticalSuccess?.after?.length===1&&branches.criticalSuccess.after[0].input?.value===-10&&(sys.description.value.includes('–5-foot status penalty to its Speeds for 1 round')?branches.success?.after?.length===1&&branches.success.after[0].input?.value===-5:!branches.success?.after?.length);
 const reviewedRelativeAttack=review.groupedTimedModifiers===true&&review.sourceId==='spells:jsWthW1Qy6tg3SwD'&&review.legacy===true&&check.input.kind==='save'&&!check.input.basic&&check.input.statistic==='will'&&sys.duration.value==='1 minute'&&!sys.duration.sustained&&sys.description.value.includes('-1 status penalty to attack rolls against creatures other than you')&&sys.description.value.includes("end of the target's next turn")&&sys.description.value.includes('status penalty is -2')&&branches.criticalSuccess===null&&branches.success?.multiplier===.5&&branches.failure?.multiplier===1&&branches.criticalFailure?.multiplier===2&&['success','failure','criticalFailure'].every(d=>branches[d]?.after?.length===1&&branches[d].packets.length===1);
 const reviewedVitalityHalving=review.groupedTimedModifiers===true&&review.sourceId==='spells:GYI4xloAgkm6tTrT'&&check.input.kind==='save'&&!check.input.basic&&check.input.statistic==='fortitude'&&sys.description.value.includes('vitality effects heal it only half as much as normal for 1 round')&&sys.description.value.includes('for 1 minute')&&Object.keys(source).length===1&&Object.values(source)[0].type==='void'&&branches.criticalSuccess===null&&branches.success?.multiplier===.5&&!branches.success.after?.length&&branches.failure?.multiplier===1&&branches.criticalFailure?.multiplier===2&&['failure','criticalFailure'].every(d=>branches[d]?.after?.length===1&&branches[d].packets.length===1);
 if(review.groupedTimedModifiers)requireThat(reviewedVitalityHalving||reviewedRelativeAttack||reviewedIcicleSpeed||reviewedAttackSpeed||review.groupedTimedModifiers===true&&check.input.kind==='save'&&!check.input.basic&&sys.description.value.includes('until the end of your next turn')&&Object.keys(source).length>=1&&Object.values(branches).every(b=>b===null||b.after?.length===1&&b.after[0].primitive==='effect.check-modifier'&&b.packets.length===Object.keys(source).length),'Unsupported grouped timed modifier review');
 const material=review.materialDamage;
 if(material!==undefined)requireThat(material==='silver'&&Object.keys(source).length===1&&!review.conditionalDice&&Object.values(source).every(p=>p.category===null&&JSON.stringify(p.materials)===JSON.stringify([material])),'Unsupported homogeneous material source');
 const row=(id,category=null,multiplier=1)=>{
  const p=source[id];
  requireThat(p?.kinds.length===1&&p.kinds[0]==='damage'&&(p.category??null)===category&&!p.applyMod&&(!p.materials?.length||material&&category===null)&&Object.hasOwn(height,id),'Unsupported structured damage component');
  const steps=Math.floor((rank-base)/interval);
  // Flat damage and flat persistent damage share the same bounded arithmetic.
  if(/^[1-9][0-9]{0,3}$/.test(p.formula)&&/^[0-9]{1,4}$/.test(height[id])){
   const value=(Number(p.formula)+steps*Number(height[id]))*multiplier;
   requireThat(Number.isSafeInteger(value)&&value>0&&value<=9999,'Unsupported flat damage amount');
   return {formula:String(value),type:p.type};
  }
  const [n,die,flat]=formulaParts(p.formula),[dn,dd,df]=/^[0-9]{1,4}$/.test(height[id])?[0,die,Number(height[id])]:formulaParts(height[id]);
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
  const splash=b.adjacentTerrain;
  if(splash)requireThat(check.input.kind==='attack'&&['success','criticalSuccess'].includes(d)&&sys.duration?.value==='1 minute'&&!sys.duration.sustained&&b.packets.length===1&&Object.keys(splash).length===2&&splash.type==='acid'&&splash.die===4&&base===2&&interval===2&&sys.description.value.includes('all spaces adjacent to the target')&&sys.description.value.includes('enters or starts its turn in the acid puddle')&&sys.description.value.includes('floor(@item.level / 2)')&&sys.description.value.includes('acid puddle damage increases by 1d4')&&!terrain,'Unsupported adjacent terrain rider');
  const zone=splash?{primitive:'effect.terrain-zone',input:{anchor:'target-and-adjacent',difficult:false,duration:{value:10,unit:'round'},damage:{formula:Math.floor(rank/2)+'d'+splash.die,type:splash.type,trigger:'enter-area-or-start-turn'}}}:terrain?{primitive:'effect.terrain-zone',input:{anchor:'target-space',difficult:false,duration:{boundary:'end',owner:'recipient',turn:'next'},damage:{formula:(terrain.baseDice+Math.floor((rank-base)/terrain.interval)*terrain.incrementDice)+'d'+terrain.die,type:terrain.type,trigger:'end-turn'}}}:undefined;
  if(terrain)requireThat(check.input.kind==='attack'&&sys.duration?.value==="until the end of the target's next turn"&&!sys.duration.sustained&&[terrain.baseDice,terrain.die,terrain.incrementDice,terrain.interval].every(Number.isSafeInteger)&&terrain.baseDice>0&&terrain.incrementDice>=0&&terrain.interval>0&&Object.keys(terrain).length===5,'Unsupported reviewed fixed terrain rider');
  requireThat(b&&Array.isArray(b.packets)&&(b.packets.length||b.persistent?.length&&b.multiplier===1||zone&&b.multiplier===1||check.input.kind==='save'&&!check.input.basic&&b.multiplier===1&&Array.isArray(b.after)&&b.after.length>0&&b.after.every(leaf=>leaf.primitive==='condition.apply'&&leaf.input?.recipient==='recipient'&&leaf.input?.duration&&!leaf.using&&!leaf.result))&&new Set(b.packets).size===b.packets.length&&[.5,1,2].includes(b.multiplier),'Invalid degree packet selection');
  const persistent=(b.persistent??[]).map(p=>{
   if(Object.hasOwn(p,'baseFlat')){
    // Source-pinned arithmetic, not arbitrary evaluation of inline prose.
    requireThat(check.input.kind==='save'&&p.type==='bleed'&&p.baseFlat===1&&p.incrementFlat===2&&p.interval===2&&[1,2].includes(p.multiplier)&&Object.keys(p).length===5&&base===1&&interval===2&&sys.description.value.includes('@Damage[(2*ceil(@item.rank/2)-1)[bleed]]')&&sys.description.value.includes('persistent bleed damage increases by 2')&&p.multiplier===b.multiplier,'Unsupported inline flat persistent scaling');
    return {formula:String((p.baseFlat+Math.floor((rank-base)/p.interval)*p.incrementFlat)*p.multiplier),type:p.type};
   }
   if(p.sourceId){requireThat([.5,1,2].includes(p.multiplier),'Invalid structured persistent scaling');return {...row(p.sourceId,'persistent',p.multiplier===.5?1:p.multiplier),...(p.multiplier===.5?{persistentMultiplier:.5}:{})};}
   // A flat amount equal to the spell rank (Needle Darts' @item.level bleed).
   if(p.perRank!==undefined){requireThat(p.perRank===1&&Object.keys(p).length===2&&typeof p.type==='string','Invalid per-rank persistent amount');return {formula:String(rank),type:p.type};}
   // A Speed penalty while the recipient takes this persistent damage (Acid Grip).
   const speed=p.speedPenaltyFt;
   if(speed!==undefined)requireThat(Number.isSafeInteger(speed)&&speed<0&&speed>=-30&&speed%5===0&&sys.description.value.includes('A creature taking persistent damage from this spell takes a –'+(-speed)+'-foot status penalty to its Speeds'),'Uncorroborated persistent Speed penalty');
   requireThat([p.baseDice,p.die,p.incrementDice,p.interval].every(Number.isSafeInteger)&&p.baseDice>0&&p.incrementDice>=0&&p.interval>0,'Invalid persistent rank formula');
   return {formula:(p.baseDice+Math.floor((rank-base)/p.interval)*p.incrementDice)+'d'+p.die,type:p.type,...(speed!==undefined?{speedPenaltyFt:speed}:{})};
  });
  const before=b.before??[],link=b.persistentLifetime,after=b.after??[];
  requireThat(Array.isArray(before)&&(link?before.length===1&&before[0].primitive==='condition.apply'&&before[0].result==='condition-grant'&&before[0].input?.conditionId===link.conditionId&&before[0].input?.name===link.name&&link.kind==='prior-condition'&&persistent.length&&before[0].input?.duration&&!after.length:!before.length),'Invalid prior condition lifetime review');
  requireThat(Array.isArray(after)&&after.every((leaf,i)=>review.sourceId==='spells:DeNz6eAUlE0IE9U3'&&check.input.kind==='attack'&&['success','criticalSuccess'].includes(d)&&after.length===1&&!link&&!persistent.length&&b.multiplier===1&&leaf.primitive==='condition.lodged-projectile'&&leaf.input?.recipient==='recipient'&&leaf.input.degree===d&&leaf.input.trigger==='recipient-next-turn-end'&&leaf.input.removal==='paid-interact'&&sys.description.value.includes('At the end of the target\'s next turn')&&sys.description.value.includes('taking 2 Interact actions to remove')&&sys.description.value.includes('The initial bolt deals full damage')||review.sourceId==='spells:ECApRjIIxD0JogOa'&&check.input.kind==='attack'&&['success','criticalSuccess'].includes(d)&&after.length===1&&!link&&!persistent.length&&leaf.primitive==='condition.impalement'&&leaf.input?.recipient==='recipient'&&leaf.input.degree===d&&leaf.input.grounding==='board-at-hit'&&JSON.stringify(leaf.input.duration)===JSON.stringify({value:10,unit:'round'})&&sys.description.value.includes('the lance impales the creature')&&sys.description.value.includes('if the creature is on the ground')||review.groupedForcedMovement===true&&check.input.kind==='attack'&&['success','criticalSuccess'].includes(d)&&after.length===1&&!link&&!persistent.length&&leaf.primitive==='movement.forced'&&leaf.input?.recipient==='recipient'&&leaf.input.direction==='away'&&leaf.input.feet===(d==='success'?5:10)&&sys.description.value.includes('knocked back '+leaf.input.feet+' feet')||review.groupedChosenMovement===true&&check.input.kind==='save'&&['success','failure','criticalFailure'].includes(d)&&after.length===1&&!link&&leaf.primitive==='movement.forced'&&leaf.input?.recipient==='recipient'&&leaf.input.direction==='chosen'&&Object.keys(leaf.input).length===3&&leaf.input.feet===(d==='success'?5:d==='failure'?10:20)&&sys.description.value.includes('moves it up to '+leaf.input.feet+' feet in a direction of your choice')||review.groupedOptionalMovement===true&&check.input.kind==='attack'&&d==='criticalSuccess'&&after.length===1&&!link&&!persistent.length&&leaf.primitive==='movement.forced'&&leaf.input?.recipient==='recipient'&&leaf.input.direction==='away'&&leaf.input.feet===10&&/can choose to [^<]*push the target 10 feet away/.test(sys.description.value)||reviewedVitalityHalving&&['failure','criticalFailure'].includes(d)&&after.length===1&&!link&&!persistent.length&&leaf.primitive==='effect.timed-property'&&leaf.input?.recipient==='recipient'&&leaf.input.property==='vitality-healing-half'&&JSON.stringify(leaf.input.duration)===JSON.stringify({value:d==='criticalFailure'?10:1,unit:'round'})||reviewedRelativeAttack&&after.length===1&&!link&&!persistent.length&&leaf.primitive==='effect.check-modifier'&&leaf.input?.recipient==='recipient'&&leaf.input.selector==='attack rolls against creatures other than origin'&&leaf.input.type==='status'&&leaf.input.value===(d==='criticalFailure'?-2:-1)&&JSON.stringify(leaf.input.duration)===JSON.stringify(d==='success'?{boundary:'end',owner:'recipient',turn:'next'}:{value:10,unit:'round'})||reviewedIcicleSpeed&&d==='criticalSuccess'&&leaf.primitive==='effect.check-modifier'&&!link&&!persistent.length&&after.length===1&&leaf.input?.recipient==='recipient'&&leaf.input.selector==='all Speeds'&&leaf.input.type==='circumstance'&&leaf.input.value===-10&&JSON.stringify(leaf.input.duration)===JSON.stringify({value:1,unit:'round'})||reviewedAttackSpeed&&leaf.primitive==='effect.check-modifier'&&!link&&!persistent.length&&after.length===1&&leaf.input?.recipient==='recipient'&&leaf.input.selector==='all Speeds'&&leaf.input.type==='status'&&[-5,-10].includes(leaf.input.value)&&JSON.stringify(leaf.input.duration)===JSON.stringify({value:1,unit:'round'})||review.groupedTimedModifiers===true&&leaf.primitive==='effect.check-modifier'&&check.input.kind==='save'&&!link&&!persistent.length&&after.length===1&&leaf.input?.recipient==='recipient'&&leaf.input.selector==='all Speeds'&&leaf.input.type==='circumstance'&&[-5,-10].includes(leaf.input.value)&&JSON.stringify(leaf.input.duration)===JSON.stringify({boundary:'end',owner:'origin',turn:'next'})||leaf.primitive==='condition.apply'&&(leaf.using==='persistent-grant'&&leaf.input?.lifetimeBinding?.kind==='prior-persistent'&&persistent.some(p=>p.type===leaf.input.lifetimeBinding.damageType)||!leaf.using&&(leaf.input?.duration||review.manualConditionRemoval===true&&leaf.input?.duration===null&&leaf.input?.interactRecovery==='self'||['Frightened','Stunned','Prone','Sickened','Fatigued','Drained','Doomed'].includes(leaf.input?.name))||i>0&&leaf.using&&['effective-condition','prior-condition'].includes(leaf.input?.lifetimeBinding?.kind)&&!leaf.input.duration&&after.slice(0,i).some(parent=>parent.primitive==='condition.apply'&&parent.result===leaf.using&&parent.input?.recipient===leaf.input.recipient&&parent.input?.conditionId===leaf.input.lifetimeBinding.conditionId&&parent.input?.name===leaf.input.lifetimeBinding.name))),'Invalid grouped lifetime rider');
  if(!zone&&!b.packets.length&&!persistent.length){requireThat(!before.length&&!link&&after.length>0&&after.every(leaf=>leaf.primitive==='condition.apply'&&leaf.input?.recipient==='recipient'&&leaf.input?.duration&&!leaf.using&&!leaf.result),'Unsupported condition-only grouped branch');table[d]=after;continue;}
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
export function linkedDefenseProgram(sys,effect,rank,requireThat,review={}){
 const d=effect?.system.duration,rules=effect?.system.rules;
 requireThat(d&&!d.sustained&&d.expiry==='turn-start'&&['rounds','minutes'].includes(d.unit)&&Number.isSafeInteger(d.value)&&d.value>0&&Array.isArray(rules)&&rules.length>0,'Unsupported defense effect lifetime');
 const unit=d.unit==='rounds'?'round':'minute';
 requireThat(sys.duration?.value===d.value+' '+unit+(d.value===1?'':'s')||d.unit==='rounds'&&d.value===1&&sys.duration?.value==='until the start of your next turn','Defense duration mismatch');
 const excluded=review.excludedDefenseRuleIndices??[];
 requireThat(Array.isArray(excluded)&&new Set(excluded).size===excluded.length&&excluded.length<rules.length&&(!excluded.length||review.manualFollowups?.length&&excluded.every(i=>Number.isSafeInteger(i)&&i>=0&&i<rules.length&&['Resistance','Weakness'].includes(rules[i].key)&&Array.isArray(rules[i].exceptions)&&rules[i].exceptions.length>0)),'Invalid explicit contextual defense exclusions');
 const defenses=rules.flatMap((rule,index)=>{
  if(excluded.includes(index))return [];
  const exceptMaterials=rule.exceptions;
  requireThat(['Resistance','Weakness'].includes(rule.key)&&Object.keys(rule).every(k=>['key','type','value','exceptions'].includes(k))&&(exceptMaterials===undefined||rule.key==='Resistance'&&rule.type==='physical'&&Array.isArray(exceptMaterials)&&exceptMaterials.length===1&&['silver','adamantine'].includes(exceptMaterials[0])),'Unsupported contextual defense rule');
  const m=typeof rule.value==='string'&&/^@item\.level(?:\s*\*\s*([1-9]))?$/.exec(rule.value);
  const f=typeof rule.value==='string'&&/^([1-9])\s*\*\s*floor\(@item\.level\/([2-9])\)$/.exec(rule.value);
  const interval=typeof rule.value==='string'&&/^([1-9][0-9]?)\s*\+\s*([1-9][0-9]?)\s*\*\s*floor\(\(@item\.level\s*-\s*([1-9])\)\s*\/\s*([2-9])\)$/.exec(rule.value);
  requireThat(!interval||Number(interval[3])===sys.level.value&&rank>=Number(interval[3]),'Uncorroborated defense heightening');
  const value=m?rank*Number(m[1]??1):f?Number(f[1])*Math.floor(rank/Number(f[2])):interval?Number(interval[1])+Number(interval[2])*Math.floor((rank-Number(interval[3]))/Number(interval[4])):rule.value;
  const types=Array.isArray(rule.type)?rule.type:[rule.type];
  requireThat(Number.isSafeInteger(value)&&value>0&&types.length>0,'Unsupported defense amount or types');
  return types.map(damageType=>({defense:rule.key==='Resistance'?'resistance':'weakness',damageType,value,...(exceptMaterials?{exceptMaterials}:{})}));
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

export {areaRiders,fixedGroundAreaRow,nextAttackFortuneProgramRow,balanceSurfaceAreaRow} from './primitive-spell-area-programs.mjs';
export { weaponRuneProgramRow } from './primitive-spell-weapon-runes.mjs';

/** Source-owned independent riders, outside attack degree gates. */
export function appendGroupedRiders(steps,review,sys,effects,requireThat){
 if(review.lightCounteraction==='ray')steps.push({primitive:'effect.counteract-light',input:{geometry:'ray'}});
 if(!review.linkedBaseSpeed)return;
 const effect=effects.get(review.dependencies?.[0]?.id),rule=effect?.system.rules?.[0],d=effect?.system.duration;
 requireThat(review.linkedBaseSpeed===true&&review.check?.input.kind==='attack'&&review.dependencies.length===1&&effect.system.rules.length===1&&rule.key==='BaseSpeed'&&Object.keys(rule).length===3&&rule.selector==='fly'&&Number.isSafeInteger(rule.value)&&rule.value>=5&&rule.value<=120&&rule.value%5===0&&d?.expiry==='turn-end'&&d.unit==='rounds'&&d.value===1&&!d.sustained&&sys.duration.value==='until the end of your next turn'&&sys.description.value.includes('Regardless of whether you hit')&&sys.description.value.includes('fly Speed of '+rule.value+' feet'),'Unsupported linked base Speed review');
 steps.push({primitive:'movement.base-speed',input:{recipient:'origin',mode:'fly',feet:rule.value,duration:{boundary:'end',owner:'origin',turn:'next'}}});
}
/** A spell ward on one creature (Sanctuary): attackers save against the
 * caster's spell DC before attacking it; the published degrees, per-turn
 * scope and hostile-action ending are the shared attackWard.ts contract. */
export function attackWardProgramRow(s,review,{cantrip,focus,traits,cost,rangeFt,attack,baseRank},requireThat,checkProgram){
 const sys=s.system,text=(sys.description?.value??'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
 const minutes=/^(\d+) minutes?$/.exec(sys.duration?.value??'');
 requireThat(review.target==='ally'&&review.attackWard==='will'&&!cantrip&&!focus&&!attack&&sys.target.value==='1 creature'&&rangeFt>0&&sys.defense?.save?.statistic==='will'&&!sys.defense.save.basic&&!sys.area&&!sys.requirements&&!Object.keys(sys.damage??{}).length&&
  minutes&&!sys.duration.sustained&&/Creatures attempting to attack the target must attempt a Will save each time/.test(text)&&/If the target uses a hostile action, the spell ends/.test(text)&&
  /Critical Success Sanctuary ends/.test(text)&&/can attempt its attack and any other attacks against the target this turn/.test(text)&&/can't attack the target and wastes the action\. It can't attempt further attacks against the target this turn/.test(text)&&
  /wastes the action and can't attempt to attack the target for the rest of/.test(text)&&!Object.keys(sys.overlays??{}).length&&!sys.heightening&&!review.dependencies?.length,'Unsupported attack ward source');
 const profiles={};
 for(let rank=baseRank;rank<=10;rank++){
  const steps=[{primitive:'effect.attack-ward',input:{recipient:'recipient',save:'will',durationRounds:Number(minutes[1])*10}}];
  checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
 }
 return {sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank,cost,rangeFt,...(sys.range.value==='touch'?{rangeText:'touch'}:{}),cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles};
}
