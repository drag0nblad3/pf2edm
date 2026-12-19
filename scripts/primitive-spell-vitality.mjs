export function areaVitalSteps(rank,energy){
 return [{primitive:'check.roll',result:'shared-amount',input:{kind:'amount',actor:'origin',formula:rank+'d8',rollPolicy:'shared-action'}},{primitive:'composition.branch',input:{when:{recipient:{trait:energy==='vitality'?'living':'undead'}},then:[{primitive:'vitality.healing',using:'shared-amount',input:{recipient:'recipient',valueBinding:'prior-shared-roll'}}],otherwise:[{primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic:'fortitude',actor:'recipient',basic:true}},...[['criticalFailure',2],['failure',1],['success',.5]].map(([degree,multiplier])=>({primitive:'composition.branch',input:{on:'save-degree',when:{degree},then:[{primitive:'damage.combat-application',using:'shared-amount',input:{recipient:'recipient',type:energy,multiplier,valueBinding:'prior-shared-roll'}}]}}))]}}];
}
export function vitalSteps(rank,energy,bonus){
 const formula=rank+'d8',healTrait=energy==='vitality'?'living':'undead';
 return [{primitive:'composition.branch',input:{when:{recipient:{trait:healTrait,willing:true}},then:[{primitive:'vitality.healing',input:{recipient:'recipient',formula:formula+(bonus?'+'+bonus*rank:'')}}],otherwise:[{primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic:'fortitude',actor:'recipient',basic:true}},{primitive:'damage.combat-application',using:'save-degree',input:{recipient:'recipient',formula,type:energy,multiplierBinding:'basic-save-degree'}}]}}];
}
/** Champion devotion touch (Lay on Hands, Touch of the Void): fixed healing
 * for the willing recipient of the spell's energy with a self/other status
 * rider, otherwise basic Fortitude damage with a -2 status AC rider on a
 * failure. Every number is read from the source overlays and corroborated
 * by the description. */
export function devotionTouchRow(s,review,checkProgram,requireThat){
 const sys=s.system,traits=sys.traits.value,v=review.devotionTouch,overlays=Object.values(sys.overlays??{}).map(o=>o.system),text=sys.description.value;
 const heal=overlays.find(o=>Object.values(o.damage??{}).some(p=>p.kinds?.includes('healing'))),harm=overlays.find(o=>o.defense?.save);
 const [hid,hp]=Object.entries(heal?.damage??{})[0]??[],[did,dp]=Object.entries(harm?.damage??{})[0]??[];
 const healTrait=v?.energy==='vitality'?'living':'undead',harmTrait=v?.energy==='vitality'?'undead':'living';
 const riderText={'AC|other':'If the target is someone other than yourself, it also gains a +2 status bonus to AC for 1 round.','damage rolls|self':'If the target is yourself, you also gain a +2 status bonus to damage rolls for 1 round.'}[v?.healRider?.selector+'|'+v?.healRider?.recipient];
 requireThat(review.target==='physiology'&&['vitality','void'].includes(v?.energy)&&traits.includes(v.energy)&&traits.includes('focus')&&traits.includes('champion')&&!traits.includes('attack')&&!traits.includes('cantrip')&&sys.time.value==='1'&&sys.range.value==='touch'&&sys.level.value===1&&!sys.defense&&!Object.keys(sys.damage??{}).length&&overlays.length===2&&
  hp?.formula==='6'&&heal.heightening?.interval===1&&heal.heightening.damage?.[hid]==='6'&&dp?.formula==='1d6'&&dp.type===v.energy&&harm.defense.save.basic===true&&harm.defense.save.statistic==='fortitude'&&harm.heightening?.interval===1&&harm.heightening.damage?.[did]==='1d6'&&
  riderText&&text.includes(riderText)&&text.includes('on a failure, the target also takes a –2 status penalty to AC for 1 round.')&&text.includes('Willing '+healTrait[0].toUpperCase()+healTrait.slice(1)+' Creature')&&text.includes(harmTrait[0].toUpperCase()+harmTrait.slice(1)+' Creature'),'Unsupported devotion touch source');
 const self={recipient:{self:true}};
 const profiles={};
 for(let rank=1;rank<=10;rank++){
  const steps=[{primitive:'composition.branch',input:{when:{recipient:{trait:healTrait,willing:true}},then:[{primitive:'vitality.healing',input:{recipient:'recipient',formula:String(6*rank)}},{primitive:'composition.branch',input:{when:v.healRider.recipient==='self'?self:{not:self},then:[{primitive:'effect.check-modifier',input:{recipient:'recipient',value:2,type:'status',selector:v.healRider.selector,duration:{value:1,unit:'round'}}}]}}],
   otherwise:[{primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic:'fortitude',actor:'recipient',basic:true}},{primitive:'damage.combat-application',using:'save-degree',input:{recipient:'recipient',formula:rank+'d6',type:v.energy,multiplierBinding:'basic-save-degree'}},{primitive:'composition.branch',input:{on:'save-degree',when:{degreeAtMost:'failure'},then:[{primitive:'effect.check-modifier',input:{recipient:'recipient',value:-2,type:'status',selector:'AC',duration:{value:1,unit:'round'}}}]}}]}}];
  checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
 }
 return {sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank:1,cost:1,rangeFt:5,cantrip:false,focus:true,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,rangeText:'touch',vitality:{energy:v.energy,touch:true}};
}
