export function groupedDamageProgram(review,sys,rank,check,requireThat,formulaParts,degrees){
 const branches=review.damageBranches,base=sys.level.value,interval=sys.heightening?.interval,source=sys.damage??{},height=sys.heightening?.damage??{};
 requireThat(Object.keys(branches).length===4&&degrees.every(d=>Object.hasOwn(branches,d))&&Number.isSafeInteger(interval)&&interval>0,'Invalid grouped attack review');
 const row=(id,category=null,multiplier=1)=>{
  const p=source[id];
  requireThat(p?.kinds.length===1&&p.kinds[0]==='damage'&&(p.category??null)===category&&!p.applyMod&&!p.materials?.length&&Object.hasOwn(height,id),'Unsupported structured damage component');
  const [n,die,flat]=formulaParts(p.formula),[dn,dd,df]=formulaParts(height[id]),steps=Math.floor((rank-base)/interval);
  requireThat(die===dd,'Mixed die scaling');
  const f=(flat+steps*df)*multiplier;
  return {formula:(n+steps*dn)*multiplier+'d'+die+(f?'+'+f:''),type:p.type};
 };
 const table={};
 for(const d of degrees){
  const b=branches[d];
  if(b===null){table[d]=[];continue;}
  requireThat(b&&Array.isArray(b.packets)&&(b.packets.length||b.persistent?.length&&b.multiplier===1)&&new Set(b.packets).size===b.packets.length&&[.5,1,2].includes(b.multiplier),'Invalid degree packet selection');
  const persistent=(b.persistent??[]).map(p=>{
   if(p.sourceId){requireThat([.5,1,2].includes(p.multiplier),'Invalid structured persistent scaling');return {...row(p.sourceId,'persistent',p.multiplier===.5?1:p.multiplier),...(p.multiplier===.5?{persistentMultiplier:.5}:{})};}
   requireThat([p.baseDice,p.die,p.incrementDice,p.interval].every(Number.isSafeInteger)&&p.baseDice>0&&p.incrementDice>=0&&p.interval>0,'Invalid persistent rank formula');
   return {formula:(p.baseDice+Math.floor((rank-base)/p.interval)*p.incrementDice)+'d'+p.die,type:p.type};
  });
  const before=b.before??[],link=b.persistentLifetime,after=b.after??[];
  requireThat(Array.isArray(before)&&(link?before.length===1&&before[0].primitive==='condition.apply'&&before[0].result==='condition-grant'&&before[0].input?.conditionId===link.conditionId&&before[0].input?.name===link.name&&link.kind==='prior-condition'&&persistent.length&&before[0].input?.duration&&!after.length:!before.length),'Invalid prior condition lifetime review');
  requireThat(Array.isArray(after)&&after.every(leaf=>leaf.primitive==='condition.apply'&&(leaf.using==='persistent-grant'&&leaf.input?.lifetimeBinding?.kind==='prior-persistent'&&persistent.some(p=>p.type===leaf.input.lifetimeBinding.damageType)||!leaf.using&&leaf.input?.duration)),'Invalid grouped lifetime rider');
  table[d]=[...before,{primitive:'damage.combat-application',...(link?{using:'condition-grant'}:{}),...(after.some(leaf=>leaf.using)?{result:'persistent-grant'}:{}),input:{recipient:'recipient',packets:b.packets.map(id=>row(id)),multiplier:b.multiplier,rounding:'whole-roll',...(persistent.length?{persistent}:{}),...(link?{lifetimeBinding:link}:{})}},...after];
 }
 return [check,{primitive:'composition.branch',input:{on:check.result,branches:table}}];
}
