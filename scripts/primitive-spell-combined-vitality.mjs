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
