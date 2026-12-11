/** Compile source-linked fixed fast healing, independent of spell identity. */
export function recurringHealingSpellRow(s,effects,review,checkProgram,requireThat){
 if(review.secondaryRecipient)return secondaryHealingRow(s,effects,review,checkProgram,requireThat);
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

/** A save packet may grant sustained healing to a separately chosen willing
 * recipient, but only when the preceding native damage receipt is positive. */
function secondaryHealingRow(s,effects,review,checkProgram,requireThat){
 const sys=s.system,traits=sys.traits.value,damage=Object.entries(sys.damage??{}),effect=effects.get(review.dependencies?.[0]?.id),rule=effect?.system?.rules?.[0],duration=effect?.system?.duration;
 requireThat(review.target==='enemy'&&review.secondaryRecipient==='willing-ally'&&review.dependencies?.length===1&&effect?.type==='effect'&&sys.description.value.includes('Item.'+effect.name+']')&&traits.includes('cantrip')&&traits.includes('hex')&&traits.includes('witch')&&sys.level.value===1&&sys.time.value==='1'&&sys.range.value==='30 feet'&&sys.target.value==='1 creature'&&sys.defense?.save?.basic===true&&sys.defense.save.statistic==='fortitude'&&damage.length===1&&damage[0][1].formula==='1d4'&&damage[0][1].type==='void'&&sys.heightening?.interval===1&&sys.heightening.damage[damage[0][0]]==='1d4'&&effect.system.rules.length===1&&rule.key==='FastHealing'&&rule.value==='@item.level'&&duration?.sustained===true&&duration.unit==='minutes'&&duration.value===1&&sys.duration.sustained===true&&sys.duration.value==='1 minute'&&!sys.area&&!sys.requirements&&!Object.keys(sys.overlays??{}).length,'Unsupported secondary recurring healing source');
 const profiles={};
 for(let rank=1;rank<=10;rank++){
  const branches=Object.fromEntries([['criticalFailure',2],['failure',1],['success',.5],['criticalSuccess',0]].map(([degree,multiplier])=>[degree,multiplier?[{primitive:'damage.combat-application',result:'dealt-damage',input:{recipient:'recipient',packets:[{formula:rank+'d4',type:'void'}],multiplier,rounding:'whole-roll'}},{primitive:'effect.recurring-healing',using:'dealt-damage',input:{recipient:'secondary',amount:rank,eligibility:'any',duration:{value:10,unit:'round',sustained:true},valueBinding:'prior-positive-damage'}}]:[]]));
  const steps=[{primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic:'fortitude',actor:'recipient',basic:true}},{primitive:'composition.branch',input:{on:'save-degree',branches}}];
  checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
 }
 return {sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank:0,cost:1,rangeFt:30,cantrip:true,focus:true,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,secondaryRecipient:review.secondaryRecipient};
}
