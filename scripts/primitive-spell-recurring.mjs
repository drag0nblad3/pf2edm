/** Compile source-linked fixed fast healing, independent of spell identity. */
export function recurringHealingSpellRow(s,effects,review,checkProgram,requireThat){
 const sys=s.system,traits=sys.traits.value,cantrip=traits.includes('cantrip'),focus=traits.includes('focus'),attack=traits.includes('attack'),baseRank=sys.level.value,cost=Number(sys.time.value),rangeFt=sys.range.value==='touch'?5:Number.parseInt(sys.range.value);
 const rangeMeta=sys.range.value==='touch'?{rangeText:'touch'}:{};
   const effect=effects.get(review.dependencies?.[0]?.id),rule=effect?.system?.rules?.[0],duration=effect?.system?.duration;
   const linear=/^@item\.level\s*\*\s*(\d+)(?:\s*-\s*(\d+))?$/.exec(rule?.value);
   const reversed=/^(\d+)\s*\*\s*@item\.level$/.exec(rule?.value);
   const multiplier=Number(linear?.[1]??reversed?.[1]),offset=-Number(linear?.[2]??0);
   const rounds=duration?.unit==='rounds'?duration.value:duration?.unit==='minutes'?duration.value*10:0;
   const eligibility=sys.target.value==='1 willing undead creature'?'undead':'living';
   const durationText=duration?.value+' '+(duration?.value===1?duration?.unit?.replace(/s$/,''):duration?.unit);
   requireThat(review.target==='ally'&&review.dependencies?.length===1&&effect?.type==='effect'&&sys.description.value.includes('Item.'+effect.name+']')&&effect.system.rules.length===1&&rule.key==='FastHealing'&&Number.isSafeInteger(multiplier)&&multiplier>0&&multiplier<=10&&Number.isSafeInteger(offset)&&baseRank*multiplier+offset>0&&effect.system.level.value===baseRank&&Number.isSafeInteger(rounds)&&rounds>0&&rounds<=600&&duration.expiry==='turn-start'&&!duration.sustained&&sys.duration.value===durationText&&!sys.duration.sustained&&['you or 1 ally','1 living creature','1 willing undead creature','1 creature'].includes(sys.target.value)&&[1,2,3].includes(cost)&&rangeFt>0&&(sys.range.value==='touch'||sys.range.value===rangeFt+' feet')&&!attack&&!cantrip&&(!focus||!traits.includes('composition')&&(eligibility==='undead'&&!traits.includes('hex')||traits.includes('hex')&&traits.includes('vitality')&&sys.target.value==='1 creature'))&&!sys.defense&&!sys.area&&!sys.requirements&&!Object.keys(sys.damage??{}).length&&!Object.keys(sys.overlays??{}).length,'Unsupported recurring healing source');
   const profiles={};
   for(let rank=baseRank;rank<=10;rank++){
    const steps=[{primitive:'effect.recurring-healing',input:{recipient:'recipient',amount:rank*multiplier+offset,eligibility,duration:{value:rounds,unit:'round'}}}];
    checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
   }
   return {sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank,cost,rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,...rangeMeta};
}
