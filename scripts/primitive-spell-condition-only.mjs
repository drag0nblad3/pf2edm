/** Source-reviewed condition-only saves and all-degree immunity. */
export function conditionOnlyProgramRow(s,review,{baseRank,end,cantrip,cost,rangeFt,focus,traits,rangeMeta,th,save,increments},requireThat,checkProgram,saveProgram){
 const sys=s.system;
   requireThat(save&&!save.basic&&review.saveBranches&&!review.linkedModifiers&&!increments.length,'No reviewed immediate program');
   if(review.conditionTimedModifiers){
    requireThat(review.conditionTimedModifiers===true&&Object.values(review.saveBranches).some(leaves=>leaves.some(leaf=>leaf.primitive==='effect.check-modifier'))&&Object.values(review.saveBranches).every(leaves=>leaves.every(leaf=>leaf.primitive==='condition.apply'||leaf.primitive==='effect.check-modifier'&&leaf.input?.recipient==='recipient'&&leaf.input.duration?.unit==='round'&&((leaf.input.selector==='Speed'&&leaf.input.value===-10&&leaf.input.type==='status'&&[1,10].includes(leaf.input.duration.value)&&sys.description.value.includes('status penalty to its Speed'))||(leaf.input.selector==='attack rolls'&&leaf.input.value===-2&&leaf.input.type==='circumstance'&&leaf.input.duration.value===1&&sys.description.value.includes('circumstance penalty to attacks while it'))))),'Unsupported condition-only timed modifier');
   }
   const ti=review.targetIncrement;
   if(ti)requireThat(!th&&review.target==='enemy'&&sys.target.value==='1 creature'&&!sys.heightening?.levels&&Object.keys(ti).length===2&&Number.isSafeInteger(ti.interval)&&ti.interval>0&&ti.increment===1&&sys.description.value.includes('Heightened (+'+ti.interval+')')&&sys.description.value.includes('You can target one additional creature.')&&(!sys.heightening||sys.heightening.type==='interval'&&sys.heightening.interval===ti.interval)&&end===10,'Unsupported interval target fanout');
   const targetRanks=ti?Object.fromEntries(Array.from({length:end-baseRank+1},(_,i)=>[String(baseRank+i),1+Math.floor(i/ti.interval)*ti.increment])):undefined;
   const profiles={};
   if(review.immunityDuration)requireThat(review.allDegreeImmunity===true&&review.immunityDuration.value===1&&review.immunityDuration.unit==='hour'&&sys.description.value.includes('temporarily immune for 1 hour')&&!sys.heightening&&sys.duration?.value==='varies'&&review.saveBranches.criticalFailure.every(leaf=>leaf.input?.duration!==null),'Uncorroborated one-hour immunity review');
   else if(review.allDegreeImmunity)requireThat(!sys.duration?.value&&!sys.heightening&&sys.description.value.includes('temporarily immune for 1 minute')&&/permanently\./.test(sys.description.value)&&review.saveBranches.criticalFailure?.length===1&&review.saveBranches.criticalFailure[0].input?.duration===null,'Uncorroborated immunity or permanent condition review');
   for(let rank=baseRank;rank<=end;rank++){
    const steps=saveProgram(save,review.saveBranches);
    if(review.allDegreeImmunity)steps.push({primitive:'composition.immunity-window',input:{recipient:'recipient',sourceBinding:'owning-spell',duration:review.immunityDuration??{value:1,unit:'minute'},outcomePolicy:'all-degrees'}});
    checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
   }
   return {sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank:cantrip?0:baseRank,cost,rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,...rangeMeta,...(th?{targetHeightening:th}:{}),...(targetRanks?{targetRanks}:{}),...(review.allDegreeImmunity?{allDegreeImmunity:true}:{}),...(review.conditionTimedModifiers?{conditionTimedModifiers:true}:{}),...(review.manualFollowups?{manualFollowups:review.manualFollowups}:{})};
}
