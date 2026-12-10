/** Compile source-linked fixed fast healing, independent of spell identity. */
export function recurringHealingSpellRow(s,effects,review,checkProgram,requireThat){
 if(review.regeneration)return regenerationRow(s,effects,review,checkProgram,requireThat);
 const sys=s.system,traits=sys.traits.value,cantrip=traits.includes('cantrip'),focus=traits.includes('focus'),attack=traits.includes('attack'),baseRank=sys.level.value,cost=Number(sys.time.value),rangeFt=review.linkedRecipient==='eidolon'?0:sys.range.value==='touch'?5:Number.parseInt(sys.range.value);
 const linked=review.linkedRecipient==='eidolon'&&sys.target.value===''&&sys.range.value===''&&traits.includes('summoner')&&focus&&sys.description.value.includes('Your eidolon gains');
 const rangeMeta=linked?{rangeText:'',linkedRecipient:'eidolon'}:sys.range.value==='touch'?{rangeText:'touch'}:{};
   const effect=effects.get(review.dependencies?.[0]?.id),rule=effect?.system?.rules?.[0],duration=effect?.system?.duration;
   const sustained=review.sustainTemporaryHp===true;
   const rules=effect?.system?.rules??[],temp=rules.find(r=>r.key==='TempHP'),identity=rules.find(r=>r.key==='RollOption');
   const validSustain=sustained&&duration?.sustained===true&&sys.duration.sustained===true&&rules.length===3&&temp?.value===rule?.value&&typeof identity?.option==='string'&&identity.option.endsWith(':origin:signature:{item|origin.signature}')&&traits.includes('composition')&&focus&&JSON.stringify(review.castTraits)===JSON.stringify(['auditory'])&&sys.description.value.includes('singing');
   const linear=/^@item\.level\s*\*\s*(\d+)(?:\s*-\s*(\d+))?$/.exec(rule?.value);
   const reversed=/^(\d+)\s*\*\s*@item\.level$/.exec(rule?.value);
   const multiplier=Number(linear?.[1]??reversed?.[1]),offset=-Number(linear?.[2]??0);
   const rounds=duration?.unit==='rounds'?duration.value:duration?.unit==='minutes'?duration.value*10:0;
   const eligibility=linked?'any':sys.target.value==='1 willing undead creature'?'undead':'living';
   const durationText=duration?.value+' '+(duration?.value===1?duration?.unit?.replace(/s$/,''):duration?.unit);
   requireThat(review.target==='ally'&&review.dependencies?.length===1&&effect?.type==='effect'&&sys.description.value.includes('Item.'+effect.name+']')&&(validSustain||!sustained&&effect.system.rules.length===1)&&rule.key==='FastHealing'&&Number.isSafeInteger(multiplier)&&multiplier>0&&multiplier<=10&&Number.isSafeInteger(offset)&&baseRank*multiplier+offset>0&&effect.system.level.value===baseRank&&Number.isSafeInteger(rounds)&&rounds>0&&rounds<=600&&duration.expiry==='turn-start'&&(validSustain||!duration.sustained&&!sys.duration.sustained)&&sys.duration.value===durationText&&(linked||['you or 1 ally','1 living creature','1 willing undead creature','1 creature'].includes(sys.target.value)&&rangeFt>0&&(sys.range.value==='touch'||sys.range.value===rangeFt+' feet'))&&[1,2,3].includes(cost)&&!attack&&!cantrip&&(!focus||linked||validSustain||!traits.includes('composition')&&(eligibility==='undead'&&!traits.includes('hex')||traits.includes('hex')&&traits.includes('vitality')&&sys.target.value==='1 creature'))&&!sys.defense&&!sys.area&&!sys.requirements&&!Object.keys(sys.damage??{}).length&&!Object.keys(sys.overlays??{}).length,'Unsupported recurring healing source');
   const profiles={};
   for(let rank=baseRank;rank<=10;rank++){
    const steps=[{primitive:'effect.recurring-healing',input:{recipient:'recipient',amount:rank*multiplier+offset,eligibility,duration:{value:rounds,unit:'round',...(sustained?{sustained:true}:{})},...(sustained?{temporaryHpOnSustain:rank*multiplier+offset}:{})}}];
    checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
   }
   return {sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank,cost,rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,...rangeMeta,...(sustained?{castTraits:review.castTraits}:{})};
}

function regenerationRow(s,effects,review,checkProgram,requireThat){
 const sys=s.system,traits=sys.traits.value,baseRank=sys.level.value,cost=Number(sys.time.value),effect=effects.get(review.dependencies?.[0]?.id),rule=effect?.system?.rules?.[0],duration=effect?.system?.duration;
 const scaling=/^ternary\(gte\(@item\.level,(\d+)\),(\d+),(\d+)\)$/.exec(rule?.value);
 requireThat(review.target==='ally'&&review.dependencies?.length===1&&effect?.type==='effect'&&sys.description.value.includes('Item.'+effect.name+']')&&effect.system.rules.length===1&&rule.key==='FastHealing'&&rule.type==='regeneration'&&Array.isArray(rule.deactivatedBy)&&rule.deactivatedBy.length>0&&scaling&&duration?.unit==='minutes'&&duration.expiry==='turn-end'&&!duration.sustained&&Number.isSafeInteger(duration.value)&&duration.value>0&&sys.duration.value===duration.value+' minute'+(duration.value===1?'':'s')&&!sys.duration.sustained&&sys.target.value==='1 willing living creature'&&sys.range.value==='touch'&&!traits.includes('focus')&&!traits.includes('cantrip')&&!traits.includes('attack')&&[1,2,3].includes(cost)&&!sys.defense&&!sys.area&&!sys.requirements&&!Object.keys(sys.damage??{}).length&&Array.isArray(review.manualFollowups),'Unsupported regeneration source');
 const profiles={};
 for(let rank=baseRank;rank<=10;rank++){
  const steps=[{primitive:'effect.recurring-healing',input:{recipient:'recipient',amount:rank>=Number(scaling[1])?Number(scaling[2]):Number(scaling[3]),eligibility:'living',duration:{value:duration.value*10,unit:'round'},regeneration:{deactivationTypes:rule.deactivatedBy}}}];
  checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
 }
 return {sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank,cost,rangeFt:5,cantrip:false,focus:false,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,rangeText:'touch',manualFollowups:review.manualFollowups};
}
