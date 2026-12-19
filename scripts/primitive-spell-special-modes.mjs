import {areaVitalSteps,vitalSteps,devotionTouchRow} from './primitive-spell-vitality.mjs';

/** Reviewed shared-target, vitality and allocated action spell modes. */
export function specialSpellProgramRow(s,review,{cantrip,focus,traits,cost,rangeFt,attack,baseRank},requireThat,checkProgram,formulaParts,sharedSaveSteps){
 const sys=s.system;
  if(review.selfHealing===true){
   const [id,p]=Object.entries(sys.damage??{})[0]??[];
   requireThat(review.target==='self'&&focus&&!cantrip&&!attack&&!sys.defense&&!sys.area&&!sys.range.value&&!sys.target.value&&!sys.duration.value&&!sys.requirements&&cost===1&&Object.keys(sys.damage??{}).length===1&&p.kinds.length===1&&p.kinds[0]==='healing'&&p.type==='vitality'&&!p.category&&!p.applyMod&&/^[1-9][0-9]*$/.test(p.formula)&&sys.heightening?.type==='interval'&&sys.heightening.interval===1&&/^[1-9][0-9]*$/.test(sys.heightening.damage[id])&&sys.counteraction===true&&sys.description.value.includes('one poison or disease')&&review.manualFollowups?.length&&!Object.keys(sys.overlays??{}).length,'Unsupported self-healing alternative');
   const profiles={};
   for(let rank=baseRank;rank<=10;rank++){
    const steps=[{primitive:'vitality.healing',input:{recipient:'recipient',formula:String(Number(p.formula)+(rank-baseRank)*Number(sys.heightening.damage[id]))}}];
    checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
   }
   return {sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank,cost,rangeFt:0,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,rangeText:'',selfHealing:true,manualFollowups:review.manualFollowups};
  }

  // Ordinary spell attacks can grant conditions without dealing damage.
  if(review.attackConditions){
   const b=review.attackConditions,ds=['criticalFailure','failure','success','criticalSuccess'];
   requireThat(attack&&review.target==='enemy'&&['1 creature','1 living creature'].includes(sys.target.value)&&rangeFt>0&&sys.range.value===rangeFt+' feet'&&[1,2,3].includes(cost)&&!sys.defense&&!sys.area&&!sys.requirements&&!Object.keys(sys.damage??{}).length&&!sys.heightening&&!Object.keys(sys.overlays??{}).length&&review.check?.primitive==='check.roll'&&review.check.result==='attack-degree'&&review.check.input?.kind==='attack'&&Object.keys(b).length===4&&ds.every(d=>Array.isArray(b[d])&&b[d].every(l=>l.primitive==='condition.apply'&&l.input?.recipient==='recipient'))&&!b.failure.length&&!b.criticalFailure.length&&b.success.length>0,'Unsupported condition-only attack source');
   const steps=[review.check,{primitive:'composition.branch',input:{on:'attack-degree',branches:b}}],profiles={};
   for(let rank=baseRank;rank<=10;rank++){checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;}
   return {sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank:cantrip?0:baseRank,cost,rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles};
  }
  if(review.sharedTargets){
   const max=review.sharedTargets,save=sys.defense?.save,ps=Object.entries(sys.damage??{}),[id,p]=ps[0]??[],height=sys.heightening;
   requireThat(review.target==='enemy'&&Number.isSafeInteger(max)&&max>=2&&max<=10&&sys.target.value==='1 or '+max+' creatures'&&[1,2,3].includes(cost)&&rangeFt>0&&sys.range.value===rangeFt+' feet'&&!attack&&save?.basic&&['fortitude','reflex','will'].includes(save.statistic)&&ps.length===1&&p.kinds.length===1&&p.kinds[0]==='damage'&&!p.category&&!p.applyMod&&!p.materials?.length&&height?.type==='interval'&&Number.isSafeInteger(height.interval)&&height.interval>0&&!Object.keys(sys.overlays??{}).length,'Unsupported shared damage source');
   const [n,die,flat]=formulaParts(p.formula),[dn,dd,df]=formulaParts(height.damage[id]);
   requireThat(die===dd,'Unsupported shared damage heightening');
   const profiles={};
   for(let rank=baseRank;rank<=10;rank++){
    const step=Math.floor((rank-baseRank)/height.interval),f=flat+step*df;
    const steps=sharedSaveSteps((n+step*dn)+'d'+die+(f?'+'+f:''),p.type,save.statistic);checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
   }
   return {sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank:cantrip?0:baseRank,cost,rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,sharedTargets:max};
  }
  if(review.devotionTouch)return devotionTouchRow(s,review,checkProgram,requireThat);
  if(review.vitality){
   const v=review.vitality,ps=Object.entries(sys.damage??{}),[id,p]=ps[0]??[],overlays=Object.values(sys.overlays??{}).map(o=>o.system);
   requireThat(review.target==='physiology'&&sys.time.value==='1 to 3'&&sys.range.value==='varies'&&baseRank===1&&!attack&&!cantrip&&!focus&&ps.length===1&&p.formula==='1d8'&&p.type===v.energy&&['vitality','void'].includes(v.energy)&&p.kinds.includes('damage')&&p.kinds.includes('healing')&&sys.defense?.save?.basic===true&&sys.defense.save.statistic==='fortitude'&&sys.heightening?.interval===1&&sys.heightening.damage[id]==='1d8'&&v.rangedBonus===8,'Unsupported vitality profile');
   requireThat(overlays.some(o=>o.time?.value==='1'&&o.range?.value==='touch')&&overlays.some(o=>o.time?.value==='2'&&o.range?.value==='30 feet'&&o.damage?.[id]?.formula==='1d8+8'&&o.heightening?.damage?.[id]==='1d8+8'),'Unbound vitality mode');
   requireThat(overlays.some(o=>o.time?.value==='3'&&o.area?.type==='emanation'&&o.area.value===30&&o.target?.value==='all living and undead creatures'),'Unbound vitality emanation');
   const profiles={},rangedProfiles={},areaProfiles={};
   for(let rank=1;rank<=10;rank++){
    const touch=vitalSteps(rank,v.energy,0),ranged=vitalSteps(rank,v.energy,v.rangedBonus);
    checkProgram(touch,review.sourceId,rank);checkProgram(ranged,review.sourceId,rank);const area=areaVitalSteps(rank,v.energy);checkProgram(area,review.sourceId,rank);profiles[String(rank)]=touch;rangedProfiles[String(rank)]=ranged;areaProfiles[String(rank)]=area;
   }
   return {sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank,cost:1,rangeFt:30,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,vitality:v,rangedProfiles,areaProfiles};
  }
  if(review.allocation){
   const a=review.allocation,ps=Object.values(sys.damage??{}),p=ps[0];
   requireThat(sys.time.value==='1 to 3'&&sys.target.value==='1 creature'&&sys.range.value===rangeFt+' feet'&&rangeFt>0&&!attack&&!sys.defense?.save&&!cantrip&&!focus&&review.target==='enemy'&&ps.length===1&&p.kinds.length===1&&p.kinds[0]==='damage'&&!p.category&&!p.applyMod&&!p.materials?.length&&!Object.keys(sys.overlays??{}).length&&!sys.heightening&&[a.baseCount,a.interval,a.increment].every(Number.isSafeInteger)&&a.baseCount>0&&a.interval>0&&a.increment>0,'Unsupported allocated action source');
   const allocation={...a,formula:p.formula,type:p.type};
   const steps=[{primitive:'damage.combat-application',input:{recipient:'recipient',packets:[{formula:p.formula,type:p.type}],multiplier:1,rounding:'whole-roll',repeat:'allocated-units'}}],profiles={};
   for(let rank=baseRank;rank<=10;rank++){checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;}
   return {sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank,cost:1,rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,profiles,allocation};
  }
}
