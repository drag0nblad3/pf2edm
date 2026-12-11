/** Compile independently reviewed fixed healing and IWR leaves sharing one
 * application. Other source riders remain explicit manual followups. */
export function combinedVitalityDefenseRow(s,effects,review,checkProgram,requireThat){
 const sys=s.system,traits=sys.traits.value,baseRank=sys.level.value,cost=Number(sys.time.value),effect=effects.get(review.dependencies?.[0]?.id),rules=effect?.system?.rules??[],duration=effect?.system?.duration;
 const heal=rules.find(r=>r.key==='FastHealing'),resist=rules.find(r=>r.key==='Resistance'),immune=rules.find(r=>r.key==='Immunity'&&Array.isArray(r.type)),custom=rules.find(r=>r.key==='Immunity'&&r.type==='custom');
 const scaling=/^ternary\(gte\(@item\.level,(\d+)\),(\d+),(\d+)\)$/.exec(resist?.value);
 const types=['acid','bleed','bludgeoning','cold','electricity','fire','force','mental','piercing','poison','slashing','sonic','spirit','vitality','void'];
 requireThat(review.target==='self'&&review.dependencies?.length===1&&effect?.type==='effect'&&sys.description.value.includes('Item.'+effect.name+']')&&rules.length===4&&Number.isSafeInteger(heal?.value)&&heal.value>0&&!heal.type&&Array.isArray(resist?.type)&&resist.type.length>0&&resist.type.every(t=>types.includes(t))&&scaling&&Array.isArray(immune?.type)&&immune.type.every(t=>types.includes(t)||t==='precision')&&JSON.stringify(custom?.definition)===JSON.stringify(['fall-damage'])&&duration?.unit==='minutes'&&duration.expiry==='turn-start'&&!duration.sustained&&duration.value===1&&sys.duration.value==='1 minute'&&!sys.duration.sustained&&sys.target.value===''&&sys.range.value===''&&traits.includes('focus')&&!traits.includes('attack')&&!traits.includes('cantrip')&&[1,2,3].includes(cost)&&!sys.defense&&!sys.area&&!sys.requirements&&!Object.keys(sys.damage??{}).length&&Array.isArray(review.manualFollowups)&&review.manualFollowups.length,'Unsupported combined vitality-defense source');
 const profiles={};
 for(let rank=baseRank;rank<=10;rank++){
  const steps=[{primitive:'effect.recurring-healing',input:{recipient:'recipient',amount:heal.value,eligibility:'any',duration:{value:10,unit:'round'}}},{primitive:'effect.damage-defense',input:{recipient:'recipient',defenses:[...resist.type.map(damageType=>({defense:'resistance',damageType,value:rank>=Number(scaling[1])?Number(scaling[2]):Number(scaling[3])})),...immune.type.concat(custom.definition).map(damageType=>({defense:'immunity',damageType,value:1}))],duration:{value:10,unit:'round'}}}];
  checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
 }
 return {sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank,cost,rangeFt:0,cantrip:false,focus:true,traits,traditions:sys.traits.traditions,target:review.target,targetText:'',profiles,rangeText:'',manualFollowups:review.manualFollowups};
}

/** A variable number of selected recipients inside an origin-centered range.
 * The cast mode owns cardinality; the same source healing leaf fans out. */
export function actionTargetHealingRow(s,review,checkProgram,requireThat,formulaParts){
 const sys=s.system,traits=sys.traits.value,baseRank=sys.level.value,packets=Object.entries(sys.damage??{}),[id,p]=packets[0]??[],height=sys.heightening,overlays=Object.values(sys.overlays??{}).map(o=>o.system);
 requireThat(review.target==='ally'&&review.actionTargetHealing?.recoveryPolicy==='preserve-wounded'&&traits.includes('focus')&&traits.includes('healing')&&traits.includes('vitality')&&!traits.includes('attack')&&!traits.includes('cantrip')&&sys.time.value==='1 to 3'&&sys.area?.type==='emanation'&&Number.isSafeInteger(sys.area.value)&&sys.area.value>0&&!sys.area.details&&sys.range.value===''&&sys.target.value==='1 living creature per action spent to Cast this Spell'&&!sys.defense&&!sys.duration.value&&!sys.duration.sustained&&!sys.requirements&&packets.length===1&&p.kinds.length===1&&p.kinds[0]==='healing'&&!p.category&&!p.applyMod&&!p.materials?.length&&height?.type==='interval'&&height.interval===1&&Object.keys(height.damage??{}).length===1&&overlays.length===3&&[1,2,3].every(n=>overlays.some(o=>Object.keys(o).length===2&&o.time?.value===String(n)&&o.target?.value===n+' living creature'+(n===1?'':'s'))),'Unsupported action-count healing source');
 const [dice,die,flat]=formulaParts(p.formula),[delta,deltaDie,deltaFlat]=formulaParts(height.damage[id]);requireThat(die===deltaDie,'Unsupported action-count healing heightening');
 const profiles={};
 for(let rank=baseRank;rank<=10;rank++){const f=flat+(rank-baseRank)*deltaFlat,formula=(dice+(rank-baseRank)*delta)+'d'+die+(f?'+'+f:'');const steps=[{primitive:'vitality.healing',input:{recipient:'recipient',formula,recoveryPolicy:review.actionTargetHealing.recoveryPolicy}}];checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;}
 return {sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank,cost:1,rangeFt:sys.area.value,cantrip:false,focus:true,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,rangeText:'',actionTargets:true};
}
