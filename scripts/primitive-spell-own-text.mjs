/** Spells that say something no other spell says, each read whole from its own
 * text. A sentence, number or overlay that differs stops the generator. The
 * programs they give are made of the same steps as every other spell's. */
export const row=(s,fingerprint,extra)=>{
 const sys=s.system,traits=sys.traits.value,cantrip=traits.includes('cantrip');
 return {sourceId:s.id,sourceFingerprint:fingerprint(s),name:s.name,publication:s.publication.title,baseRank:cantrip?0:sys.level.value,cost:Number(sys.time.value),rangeFt:Number.parseInt(sys.range.value),cantrip,focus:traits.includes('focus'),traits,traditions:sys.traits.traditions,...extra};
};
export const own=(sources,excluded,mark)=>[...sources.values()].filter(s=>s.type==='spell'&&s.parentId===null&&!excluded.has(s.id)&&s.publication.remaster&&(s.system?.description?.value??'').includes(mark));

/** Several rays or splinters, each its own attack at its own target. The
 * multiple attack penalty rises only after the last roll (`volley`). */
export function volleyRows(sources,excluded,fingerprint,checkProgram){
 const splinters=/^<p>[^.]+\. Make a spell attack roll against a single creature\. On a hit, the \w+ deal (\d+)d(\d+) (\w+) damage\. The \w+ deal double damage on a critical hit and @Damage\[\(floor\(@item\.level\/2\)\)\[bleed\]\] damage\. You can spend a third action while casting this spell to fire \w+ at two different targets instead of one\. These attacks each increase your multiple attack penalty, but you don't increase your multiple attack penalty until after you make both spell attack rolls for <em>[^<]+<\/em>\.<\/p><hr \/><p><strong>Heightened \(\+2\)<\/strong> Increase the damage dealt to each target by (\d+)d(\d+) and the persistent bleed damage by 1\.<\/p>$/;
 const rays=/^<p>[^.]+\. Make a spell attack roll against a single creature\. On a hit, the target takes (\d+)d(\d+) (\w+) damage, and on a critical hit, the target takes double damage\.<\/p>\s*<p>For each additional action you use when Casting the Spell, you can fire an additional ray at a different target, to a maximum of three rays targeting three different targets for 3 actions\. These attacks each increase your multiple attack penalty, but you don't increase your multiple attack penalty until after you make all the spell attack rolls for <em>[^<]+<\/em>\. If you spend 2 or more actions Casting the Spell, the damage increases to (\d+)d(\d+) (\w+) damage on a hit, and it still deals double damage on a critical hit\.<\/p>\s*<hr \/>\s*<p><strong>Heightened \(\+1\)<\/strong> The damage to each target increases by (\d+)d(\d+) for the 1-action version, or by (\d+)d(\d+) for the 2-action and 3-action versions\.<\/p>$/;
 return own(sources,excluded,"but you don't increase your multiple attack penalty until after you make").map(s=>{
  const sys=s.system,html=sys.description.value,one=splinters.exec(html),many=rays.exec(html),base=sys.level.value,overlays=Object.values(sys.overlays??{});
  const packet=(damage,heightening,interval)=>{const [[id,p]=[],...rest]=Object.entries(damage??{});return !rest.length&&p&&p.category===null&&heightening?.interval===interval?[p.formula,p.type,heightening.damage?.[id]]:[];};
  let casts;
  if(one){
   const [,n,die,type,more,again]=one,data=packet(sys.damage,sys.heightening,2);
   if(sys.time.value!=='2 or 3'||sys.target.value!=='1 or 2 creatures'||data.join()!==[n+'d'+die,type,more+'d'+again].join()||die!==again)throw Error('Unread volley '+s.id);
   const at=rank=>({formula:Number(n)+Math.floor((rank-base)/2)*Number(more)+'d'+die,type,bleed:Math.floor(rank/2)});
   casts=[[2,1,at],[3,2,at]];
  }else if(many){
   const [,n,die,type,n2,die2,type2,more,moreDie,more2,moreDie2]=many,at=t=>overlays.find(o=>o.overlayType==='override'&&o.system.time.value===t)?.system,single=at('1'),more1=at('2 or 3');
   if(sys.time.value!=='1 to 3'||overlays.length!==2||new Set([die,die2,moreDie,moreDie2]).size!==1||type!==type2||packet(single?.damage,single?.heightening,1).join()!==[n+'d'+die,type,more+'d'+die].join()||packet(more1?.damage,more1?.heightening,1).join()!==[n2+'d'+die,type,more2+'d'+die].join())throw Error('Unread volley '+s.id);
   const grown=(first,step)=>rank=>({formula:Number(first)+(rank-base)*Number(step)+'d'+die,type});
   casts=[[1,1,grown(n,more)],[2,2,grown(n2,more2)],[3,3,grown(n2,more2)]];
  }
  if(!casts||sys.defense||sys.area||sys.duration.value)throw Error('Unread volley '+s.id);
  const [first,...others]=casts.map(([cost,targets,at])=>{
   const profiles={};
   for(let rank=base;rank<=10;rank++){
    const {formula,type,bleed}=at(rank),hit=multiplier=>({primitive:'damage.combat-application',input:{recipient:'recipient',packets:[{formula,type}],multiplier,rounding:'whole-roll',...(bleed&&multiplier===2?{persistent:[{formula:String(bleed),type:'bleed'}]}:{})}});
    const steps=[{primitive:'check.roll',result:'attack-degree',input:{kind:'attack',statistic:'spell-attack',actor:'origin',rangeMode:'ranged',...(targets>1?{volley:true}:{})}},
     {primitive:'composition.branch',input:{on:'attack-degree',branches:{criticalFailure:[],failure:[],success:[hit(1)],criticalSuccess:[hit(2)]}}}];
    checkProgram(steps,s.id,rank);profiles[String(rank)]=steps;
   }
   return {cost,rangeFt:Number.parseInt(sys.range.value),target:'enemy',targetText:targets>1?targets+' creatures':'1 creature',traits:sys.traits.value,profiles,...(targets>1?{exactTargets:targets,targetRanks:Object.fromEntries(Object.keys(profiles).map(r=>[r,targets]))}:{})};
  });
  return row(s,fingerprint,{...first,actionCasts:[first,...others]});
 });
}

/** A thrown or spat attack its caster makes again on later turns: by the first
 * Sustain of each (Spectral Blade), or by an action of its own (Camel Spit, Biting Words). */
export function repeatedAttackRows(sources,excluded,fingerprint,checkProgram){
 const blade=/^<p>[^.]+\. You throw the blade when you Cast this Spell and the first time you Sustain this spell on subsequent turns, making a ranged spell attack against the AC of a creature within (\d+) feet\. On a hit, you deal (\d+)d(\d+) (\w+) damage \(or double damage on a critical hit\)\. These attacks ignore any circumstance bonuses the target has to AC\.<\/p>\s*<hr \/>\s*<p><strong>Heightened \(\+1\)<\/strong> The damage increases by (\d+)d(\d+)\.<\/p>$/;
 const again=/^<p>[^.]+\. You can (?:spit at a foe once you finish|attack with your words once when you finish) Casting the Spell,? and can repeat the attack once on each of your subsequent turns by taking a single action, which has the ([a-z]+), ([a-z]+), and ([a-z]+) traits\. After your third (?:spit attack|attack total), the spell ends\.(?:<\/p>\s*<p>)? ?When you attack with [a-z ]+, make a ranged spell attack roll against a creature within (\d+) feet, dealing (\d+)d(\d+) (\w+) damage(?: and causing the target to be @UUID\[[^\]]+\.(Dazzled)\] for 1 round if you hit\. On a critical hit, you deal double damage and the target takes @Damage\[@item\.level\[persistent,(\w+)\]\] damage| if you hit \(or double damage on a critical hit\))\.<\/p>\s*<hr \/>\s*<p><strong>Heightened \(\+1\)<\/strong> The damage increases by (\d+)d(\d+)(, and the persistent damage on a critical hit is increased by 1)?\.<\/p>$/;
 return [...own(sources,excluded,'You throw the blade when you Cast this Spell and the first time you Sustain'),...own(sources,excluded,'can repeat the attack once on each of your subsequent turns')].map(s=>{
  const sys=s.system,html=sys.description.value,thrown=blade.exec(html),said=again.exec(html),base=sys.level.value,profiles={},[[id,part]=[],...rest]=Object.entries(sys.damage??{});
  const [range,dice,die,type,...tail]=thrown?.slice(1)??said?.slice(4)??[],[dazzles,lasting,more,moreDie,grows]=thrown?[,,...tail]:tail,traits=said?.slice(1,4);
  if(!range||!!dazzles!==!!grows||dazzles&&lasting!==type||traits?.some(t=>!sys.traits.value.includes(t))||die!==moreDie||rest.length||part?.formula!==dice+'d'+die||part.type!==type||part.category!==null||sys.heightening?.interval!==1||sys.heightening.damage?.[id]!==more+'d'+die||sys.range.value&&sys.range.value!==range+' feet'||!['','1 creature'].includes(sys.target.value)||sys.area||sys.defense||sys.duration.value!=='1 minute'||!sys.traits.value.includes('attack')||sys.duration.sustained)throw Error('Unread repeated attack '+s.id);
  const dazzled={primitive:'condition.apply',input:{recipient:'recipient',conditionId:'conditions:TkIyaNPgTZFBCCuh',name:'Dazzled',value:null,duration:{value:1,unit:'round'}}};
  for(let rank=base;rank<=10;rank++){
   const hit=multiplier=>[{primitive:'damage.combat-application',input:{recipient:'recipient',packets:[{formula:Number(dice)+(rank-base)*Number(more)+'d'+die,type}],multiplier,rounding:'whole-roll',...(dazzles&&multiplier===2?{persistent:[{formula:String(rank),type}]}:{})}},...(dazzles?[dazzled]:[])];
   const steps=[{primitive:'check.roll',result:'attack-degree',input:{kind:'attack',statistic:'spell-attack',actor:'origin',rangeMode:'ranged',...(thrown?{reduceCircumstanceAC:4}:{})}},
    {primitive:'composition.branch',input:{on:'attack-degree',branches:{criticalFailure:[],failure:[],success:hit(1),criticalSuccess:hit(2)}}}];
   checkProgram(steps,s.id,rank);profiles[String(rank)]=steps;
  }
  return row(s,fingerprint,{rangeFt:Number(range),rangeText:sys.range.value,target:'enemy',targetText:sys.target.value,profiles,sustainRepeat:{rounds:10,...(thrown?{onceATurn:true}:{casts:{count:2,traits}})}});
 });
}

/** Loose Time's Arrow: an extra action for its targets, for the named actions only. */
export function quickeningRows(sources,excluded,fingerprint,checkProgram){
 const said=/^<p>[^.]+\. All affected targets are @UUID\[[^\]]+\.Quickened\]\. They can use the extra action only to (Step|Stride|Strike) or (Step|Stride|Strike)\.<\/p>$/;
 return own(sources,excluded,'They can use the extra action only to').map(s=>{
  const sys=s.system,m=said.exec(sys.description.value),many=/^up to ([2-9]) creatures$/.exec(sys.target.value),profiles={};
  if(!m||!many||sys.area||sys.defense||sys.requirements||Object.keys(sys.damage??{}).length||sys.heightening||!/^\d+ feet$/.test(sys.range.value)||sys.duration.value!=='until the end of your next turn'||sys.duration.sustained)throw Error('Unread quickening spell '+s.id);
  for(let rank=sys.level.value;rank<=10;rank++){
   const steps=[{primitive:'condition.apply',input:{recipient:'recipient',conditionId:'conditions:nlCjDvLMf2EkV2dl',name:'Quickened',value:null,extraActions:m.slice(1).map(a=>a.toLowerCase()),duration:{boundary:'end',owner:'origin',turn:'next'}}}];
   checkProgram(steps,s.id,rank);profiles[String(rank)]=steps;
  }
  return row(s,fingerprint,{target:'ally',targetText:sys.target.value,profiles,directCondition:true,targetRanks:Object.fromEntries(Object.keys(profiles).map(r=>[r,Number(many[1])]))});
 });
}

/** Tidal Surge: a wave that carries its target where the caster points. */
export function tidalRows(sources,excluded,fingerprint,checkProgram){
 const said=/^<p>[^.]+\. You move the target up to (\d+) feet in any direction along the ground or (\d+) feet through a body of water\. An unwilling target can attempt a Fortitude save, and it avoids being moved if it succeeds\.<\/p>$/;
 return own(sources,excluded,'feet in any direction along the ground or').map(s=>{
  const sys=s.system,m=said.exec(sys.description.value),profiles={};
  if(!m||sys.area||sys.defense?.save?.statistic!=='fortitude'||sys.defense.save.basic||sys.requirements||Object.keys(sys.damage??{}).length||sys.heightening||!/^\d+ feet$/.test(sys.range.value)||sys.target.value!=='1 creature'||sys.duration.value)throw Error('Unread wave spell '+s.id);
  for(let rank=sys.level.value;rank<=10;rank++){
   const steps=[{primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic:'fortitude',actor:'recipient',basic:false}},
    ...['criticalFailure','failure'].map(degree=>({primitive:'composition.branch',input:{on:'save-degree',when:{degree},then:[{primitive:'movement.forced',input:{recipient:'recipient',direction:'chosen',feet:Number(m[1]),waterFeet:Number(m[2])}}]}}))];
   checkProgram(steps,s.id,rank);profiles[String(rank)]=steps;
  }
  return row(s,fingerprint,{target:'enemy',targetText:sys.target.value,profiles,directionChoice:'forced-movement',manualFollowups:['Moving a willing ally, who needs no save, is not offered; move that token by hand.']});
 });
}

/** Protector Tree: an object in one square that takes damage for its neighbours. */
export function guardianTreeRows(sources,excluded,fingerprint,checkProgram){
 const said=/^<p>A Medium tree suddenly grows in an unoccupied square within range\. The tree has AC 10 and (\d+) Hit Points\. Whenever an ally adjacent to the tree is hit by a Strike, the tree interposes its branches and takes the damage first\. Any additional damage beyond what it takes to reduce the tree to 0 Hit Points is dealt to the original target\. The tree isn't large enough to impede movement through its square\. If the tree is in soil and survives to the end of the spell's duration, it remains as an ordinary, non-magical tree and continues to grow and thrive\. The GM might determine that the tree disappears immediately in certain inhospitable situations\.<\/p><hr \/><p><strong>Heightened \(\+1\)<\/strong> The tree has an additional (\d+) Hit Points\.<\/p>$/;
 return own(sources,excluded,'the tree interposes its branches').map(s=>{
  const sys=s.system,m=said.exec(sys.description.value),profiles={};
  if(!m||sys.area||sys.defense||sys.duration.value!=='1 minute'||sys.duration.sustained||sys.target.value||Object.keys(sys.damage??{}).length)throw Error('Unread guardian tree '+s.id);
  for(let rank=sys.level.value;rank<=10;rank++){
   const steps=[{primitive:'effect.guardian-tree',input:{anchor:'cast-area',armorClass:10,hitPoints:Number(m[1])+(rank-sys.level.value)*Number(m[2]),duration:{value:10,unit:'round'}}}];
   checkProgram(steps,s.id,rank);profiles[String(rank)]=steps;
  }
  return row(s,fingerprint,{target:'area',targetText:'',profiles,area:{type:'burst',value:5},areaSquare:true,areaTerrain:true});
 });
}

/** Avenging Wildwood: a tree in one square that Strikes at the cast and at each Sustain. */
export function animatedTreeRows(sources,excluded,fingerprint,checkProgram){
 const said=/^<p>A Medium tree sprouts in an unoccupied square within range, its branches capable of striking out at your foes\. This animated tree uses your spell attack modifier for its attack rolls and your spell DC for its AC\. Its saving throw modifiers are equal to your spell DC – 10, and it has (\d+) Hit Points\. Other creatures can't occupy its space, but allies can pass through its space\. When you Cast the Spell and each time you Sustain it, you can have the tree make a branches Strike against a creature within (\d+) feet of it, dealing (\d+)d(\d+) (\w+), (\w+), or (\w+) damage\. You choose the damage type each time\.<\/p>\s*<p>If the tree is in soil and survives to the end of the spell's duration, it remains as an ordinary, non-magical tree and continues to grow and thrive\. The GM might determine that the tree disappears immediately in certain inhospitable situations\.<\/p>\s*<hr \/>\s*<p><strong>Heightened \(\+2\)<\/strong> The animated tree has (\d+) additional Hit Points, and its branches Strike deals (\d+)d(\d+) additional damage\.<\/p>$/;
 return own(sources,excluded,'you can have the tree make a branches Strike').map(s=>{
  const sys=s.system,m=said.exec(sys.description.value),overlays=Object.values(sys.overlays??{}),profiles={};
  if(!m||sys.area||sys.defense||sys.target.value||Object.keys(sys.damage??{}).length||sys.duration.value!=='1 minute'||sys.duration.sustained!==true)throw Error('Unread animated tree '+s.id);
  const [,hp,reach,dice,die,a,b,c,moreHp,more,moreDie]=m,types=[a,b,c];
  if(die!==moreDie||overlays.length!==3||types.some(type=>!overlays.some(o=>{const [[id,part]=[],...rest]=Object.entries(o.system.damage??{});return !rest.length&&part?.formula===dice+'d'+die&&part.type===type&&part.category===null&&o.system.heightening?.interval===2&&o.system.heightening.damage?.[id]===more+'d'+die;})))throw Error('Unread animated tree damage '+s.id);
  for(let rank=sys.level.value;rank<=10;rank++){
   const steps=Math.floor((rank-sys.level.value)/2),program=[{primitive:'effect.guardian-tree',input:{anchor:'cast-area',armorClass:'spell-dc',hitPoints:Number(hp)+steps*Number(moreHp),strike:{formula:Number(dice)+steps*Number(more)+'d'+die,types,reachFt:Number(reach)},duration:{value:10,unit:'round',sustained:true}}}];
   checkProgram(program,s.id,rank);profiles[String(rank)]=program;
  }
  return row(s,fingerprint,{target:'area',targetText:'',profiles,area:{type:'burst',value:5},areaSquare:true,areaTerrain:true,manualFollowups:['Enemies can Strike the tree. Areas and effects that call for a save do not reach it by themselves.']});
 });
}

/** Tacky Pine Sap: difficult ground that burns up, with whoever stands on it, at the first fire. */
export function ignitingGroundRows(sources,excluded,fingerprint,checkProgram){
 const said=/^<p>[^.]+\. This area becomes difficult terrain\. When a creature within the area uses a fire effect or receives fire damage, the sap ignites, dealing @Damage\[floor\(@item\.rank \/2\)d6\[persistent,fire\]\] damage to anyone standing on it; this burns up the sap, removing it and its difficult terrain\.<\/p><hr \/><p><strong>Heightened \(\+2\)<\/strong> The persistent fire damage increases by 1d6\.<\/p>$/;
 return own(sources,excluded,'the sap ignites').map(s=>{
  const sys=s.system,packets=Object.values(sys.damage??{}),profiles={};
  if(!said.test(sys.description.value)||packets.length!==1||packets[0].formula!=='1d6'||packets[0].type!=='fire'||packets[0].category!=='persistent'||sys.area?.type!=='burst'||sys.duration.value!=='1 minute'||sys.duration.sustained||sys.defense)throw Error('Unread igniting ground '+s.id);
  for(let rank=sys.level.value;rank<=10;rank++){
   const steps=[{primitive:'effect.terrain-zone',input:{anchor:'cast-area',difficult:true,ignites:{by:'fire',persistent:{formula:Math.floor(rank/2)+'d6',type:'fire'}},duration:{value:10,unit:'round'}}}];
   checkProgram(steps,s.id,rank);profiles[String(rank)]=steps;
  }
  return row(s,fingerprint,{target:'area',targetText:'',profiles,area:{type:'burst',value:sys.area.value},areaTerrain:true,manualFollowups:['A creature inside that uses a fire effect without taking fire damage does not light the sap by itself.']});
 });
}

/** Mindlink and Thoughtful Gift: a message, or one held object, for one willing creature. */
export function deliveryRows(sources,excluded,fingerprint,checkProgram){
 const mind=/^<p>You link your mind to the target's mind and mentally impart to that target an amount of information in an instant that could otherwise be communicated in 10 minutes\.<\/p>$/;
 const gift=/^<p>You teleport one object of light or negligible Bulk held in your hand to the target\. The object appears instantly in the target's hand if they have a free hand, or at their feet if they don't\. The target knows what object you're attempting to send them\. If the target is Unconscious or refuses to accept your gift, or if the spell would teleport a creature \(even if the creature is inside an extradimensional container\), the spell fails\.<\/p>\s*(?:<hr \/>)?\s*<p><strong>Heightened \(3rd\)<\/strong> The spell's range increases to 500 feet\.<\/p>\s*<p><strong>Heightened \(5th\)<\/strong> As 3rd rank, and the object's maximum Bulk increases to 1\./;
 const plain=html=>html.replace(/@UUID\[[^\]]*\.([A-Za-z]+)\](?:\{([^}]*)\})?/g,(_,name,label)=>label??name).trim();
 const rows=(mark,said,step,more={})=>own(sources,excluded,mark).map(s=>{
  const sys=s.system,profiles={};
  if(!said.test(plain(sys.description.value))||sys.target.value!=='1 willing creature'||sys.area||sys.defense||sys.duration.value||Object.keys(sys.damage??{}).length)throw Error('Unread delivery '+s.id);
  for(let rank=sys.level.value;rank<=10;rank++){const steps=[step(rank)];checkProgram(steps,s.id,rank);profiles[String(rank)]=steps;}
  return row(s,fingerprint,{target:'ally',targetText:sys.target.value,delivery:true,profiles,...(sys.range.value==='touch'?{rangeFt:5,rangeText:'touch'}:{}),...more});
 });
 return [...rows('mentally impart to that target',mind,()=>({primitive:'effect.communicate',input:{recipient:'recipient'}})),
  ...rows('You teleport one object of light',gift,rank=>({primitive:'effect.send-held-item',input:{recipient:'recipient',maxBulk:rank>=5?1:.1}}),{farther:{rank:3,rangeFt:500}})];
}

/** Seven low-level and focus occult-only spells read whole from their pinned text:
 * Liberating Command, Ill Omen, Hypercognition, Jealous Hex, Malicious Shadow, Astral Rain, Ghostly Shift. */
export function tacticalOccultRows(sources,excluded,fingerprint,checkProgram){
 const out=[];
 const save=(statistic,basic)=>({primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic,actor:'recipient',basic}});
 const branch=(on,branches)=>({primitive:'composition.branch',input:{on,branches}});
 // 1. Liberating Command: recipient spends its reaction to Escape if held.
 for(const s of own(sources,excluded,'immediately use a reaction to attempt to [[/act escape]]')){
  const sys=s.system,said=/^<p>[^.]+\. If the target is @UUID\[[^\]]+\.Grabbed\], @UUID\[[^\]]+\.Immobilized\], or @UUID\[[^\]]+\.Restrained\], it can immediately use a reaction to attempt to \[\[\/act escape\]\]\.<\/p>$/;
  if(!said.test(sys.description.value)||sys.time.value!=='1'||sys.range.value!=='60 feet'||sys.target.value!=='1 creature'||sys.area||sys.defense||sys.duration.value)throw Error('Unread liberating command '+s.id);
  const profiles={};
  for(let rank=sys.level.value;rank<=10;rank++){
   const steps=[{primitive:'escape.granted-reaction',input:{recipient:'recipient'}}];
   checkProgram(steps,s.id,rank);profiles[String(rank)]=steps;
  }
  out.push(row(s,fingerprint,{target:'ally',targetText:sys.target.value,profiles}));
 }
 // 2. Ill Omen: Will save misfortune on first (fail) or every (crit fail) attack roll or skill check for 1 round.
 for(const s of own(sources,excluded,'The target is struck with misfortune')){
  const sys=s.system,said=/^<p>The target is struck with misfortune, which throws it off balance\. The target must attempt a Will save\.<\/p>\s*<p><strong>Success<\/strong> The target is unaffected\.<\/p>\s*<p><strong>Failure<\/strong> The first time during the duration that the target attempts an attack roll or skill check, it must roll twice and use the worse result\.<\/p>\s*<p><strong>Critical Failure<\/strong> Every time during the duration that the target attempts an attack roll or skill check, it must roll twice and use the worse result\.<\/p>\s*<p>@UUID\[Compendium\.pf2e\.spell-effects\.Item\.Spell Effect: Ill Omen\]<\/p>$/;
  if(!said.test(sys.description.value)||sys.time.value!=='2'||sys.range.value!=='30 feet'||sys.target.value!=='1 creature'||sys.defense?.save?.statistic!=='will'||sys.duration.value!=='1 round')throw Error('Unread ill omen '+s.id);
  const profiles={};
  for(let rank=sys.level.value;rank<=10;rank++){
   const steps=[save('will',false),branch('save-degree',{criticalSuccess:[],success:[],
    failure:[{primitive:'effect.misfortune',input:{recipient:'recipient',mode:'once',skills:true,rounds:1}}],
    criticalFailure:[{primitive:'effect.misfortune',input:{recipient:'recipient',mode:'all',skills:true,rounds:1}}]})];
   checkProgram(steps,s.id,rank);profiles[String(rank)]=steps;
  }
  out.push(row(s,fingerprint,{target:'enemy',targetText:sys.target.value,profiles}));
 }
 // 3. Hypercognition: instantly use up to 6 Recall Knowledge actions without triggers.
 for(const s of own(sources,excluded,'instantly use up to 6 Recall Knowledge actions')){
  const sys=s.system,said=/^<p>[^.]+\. You can instantly use up to 6 Recall Knowledge actions as part of Casting this Spell\. For these actions, you can't use any special abilities, reactions, or free actions that trigger when you Recall Knowledge\.<\/p>$/;
  if(!said.test(sys.description.value)||sys.time.value!=='1'||sys.range.value||sys.target.value||sys.area||sys.defense||sys.duration.value)throw Error('Unread hypercognition '+s.id);
  const profiles={};
  for(let rank=sys.level.value;rank<=10;rank++){
   const steps=[{primitive:'knowledge.recall-burst',input:{count:6}}];
   checkProgram(steps,s.id,rank);profiles[String(rank)]=steps;
  }
  out.push(row(s,fingerprint,{rangeFt:0,rangeText:'',target:'self',targetText:'',profiles}));
 }
 // 4. Jealous Hex: Will save curse matching target's highest attribute modifier (1 on fail, 2 on crit fail).
 for(const s of own(sources,excluded,'cursed with an adverse condition depending on its highest attribute modifier')){
  const sys=s.system,said=/^<p>[^.]+\. The target is cursed with an adverse condition depending on its highest attribute modifier: Strength \(@UUID\[[^\]]+\.Enfeebled\]\); Dexterity \(@UUID\[[^\]]+\.Clumsy\]\); Constitution \(@UUID\[[^\]]+\.Drained\]\); or Intelligence, Wisdom, or Charisma \(@UUID\[[^\]]+\.Stupefied\]\)\. On a tie, the creature decides which of the conditions associated with the tied attributes to take\. The target must attempt a Will save\. At the start of each of your turns, the target can attempt another Will save, ending the effect on a success\.<\/p><hr \/><p><strong>Success<\/strong> The target is unaffected\.<\/p>\s*<p><strong>Failure<\/strong> The condition's value is 1\.<\/p>\s*<p><strong>Critical Failure<\/strong> The condition's value is 2<\/p>$/;
  if(!said.test(sys.description.value)||sys.time.value!=='1'||sys.range.value!=='30 feet'||sys.target.value!=='1 creature'||sys.defense?.save?.statistic!=='will'||sys.duration.value!=='1 minute')throw Error('Unread jealous hex '+s.id);
  const profiles={};
  for(let rank=sys.level.value;rank<=10;rank++){
   const steps=[save('will',false),branch('save-degree',{criticalSuccess:[],success:[],
    failure:[{primitive:'condition.by-highest-attribute',input:{recipient:'recipient',value:1,rounds:10}}],
    criticalFailure:[{primitive:'condition.by-highest-attribute',input:{recipient:'recipient',value:2,rounds:10}}]})];
   checkProgram(steps,s.id,rank);profiles[String(rank)]=steps;
  }
  out.push(row(s,fingerprint,{target:'enemy',targetText:sys.target.value,profiles,manualFollowups:['The target can attempt another Will save at the start of each of your turns to end the curse early.']}));
 }
 // 5. Malicious Shadow: sustained melee spell attack with chosen B/P/S damage, repeated on Sustain.
 for(const s of own(sources,excluded,'The shadow\'s Strikes are melee spell attacks')){
  const sys=s.system,said=/^<p>[^.]+\. The shadow moves along with the target, always remaining within reach\. When you Cast the Spell, and each time you Sustain it, the shadow Strikes the target\. The shadow's Strikes are melee spell attacks that deal 2d10 damage\. You choose the type of damage \(bludgeoning, piercing, or slashing\) when you Cast the Spell\. The shadow uses and contributes to your multiple attack penalty\. The shadow doesn't take up space, grant flanking, or have any other attributes a creature would\. The shadow can't make any attacks other than its Strike\.<\/p>\s*<p>The shadow vanishes if the target ceases to cast a shadow \(usually if it moves into complete darkness or light\)\. If another effect is controlling the target's shadow when you cast <em>malicious shadow<\/em>, you can attempt to counteract that effect to temporarily take control of the shadow for <em>malicious shadow<\/em>'s duration\.<\/p><hr \/><p><strong>Heightened \(\+2\)<\/strong> The Strike damage increases by 1d10\.<\/p>$/;
  if(!said.test(sys.description.value)||sys.time.value!=='2'||sys.range.value!=='30 feet'||sys.target.value!=='1 creature'||sys.duration.value!=='1 minute'||!sys.duration.sustained)throw Error('Unread malicious shadow '+s.id);
  const types=['bludgeoning','piercing','slashing'],profiles={};
  for(let rank=sys.level.value;rank<=10;rank++){
   const dice=2+Math.floor((rank-sys.level.value)/2),alternatives={};
   for(const type of types){
    const hit=m=>[{primitive:'damage.combat-application',input:{recipient:'recipient',packets:[{formula:dice+'d10',type}],multiplier:m,rounding:'whole-roll'}}];
    const steps=[{primitive:'check.roll',result:'attack-degree',input:{kind:'attack',statistic:'spell-attack',actor:'origin',rangeMode:'melee'}},
     branch('attack-degree',{criticalFailure:[],failure:[],success:hit(1),criticalSuccess:hit(2)})];
    checkProgram(steps,s.id,rank);alternatives[type]=steps;
   }
   profiles[String(rank)]={alternatives};
  }
  out.push(row(s,fingerprint,{target:'enemy',targetText:sys.target.value,castChoice:{alternatives:types.map(k=>({key:k,sourceLabel:k[0].toUpperCase()+k.slice(1)}))},variantRanges:Object.fromEntries(types.map(k=>[k,30])),profiles,sustainRepeat:{rounds:10,onceATurn:true}}));
 }
 // 6. Astral Rain: 5-ft square (cube), bludgeoning or piercing choice, basic Reflex on cast and entry until next turn start.
 for(const s of own(sources,excluded,'takes 4d4 bludgeoning or piercing damage (your choice), with a basic Reflex saving throw')){
  const sys=s.system,said=/^<p>[^.]+\. Any creature that's in the area or enters the area before the start of your next turn takes 4d4 bludgeoning or piercing damage \(your choice\), with a basic Reflex saving throw\.<\/p><hr \/><p><strong>Heightened \(\+1\)<\/strong> The damage increases by 1d4\.<\/p>$/;
  if(!said.test(sys.description.value)||sys.time.value!=='2'||sys.range.value!=='60 feet'||sys.area?.type!=='cube'||sys.area.value!==5||sys.defense?.save?.statistic!=='reflex'||!sys.defense.save.basic)throw Error('Unread astral rain '+s.id);
  const types=['bludgeoning','piercing'],profiles={};
  for(let rank=sys.level.value;rank<=10;rank++){
   const formula=4+(rank-sys.level.value)+'d4',alternatives={};
   for(const type of types){
    const hit=m=>[{primitive:'damage.combat-application',using:'shared-amount',input:{recipient:'recipient',type,multiplier:m,valueBinding:'prior-shared-roll'}}];
    const steps=[{primitive:'check.roll',result:'shared-amount',input:{kind:'amount',actor:'origin',formula,rollPolicy:'shared-action'}},
     save('reflex',true),branch('save-degree',{criticalSuccess:[],success:hit(.5),failure:hit(1),criticalFailure:hit(2)}),
     {primitive:'effect.terrain-zone',input:{anchor:'cast-area',difficult:false,damage:{formula,type,trigger:'enter-area',save:{statistic:'reflex',basic:true}},duration:{boundary:'start',owner:'origin',turn:'next'}}}];
    checkProgram(steps,s.id,rank);alternatives[type]=steps;
   }
   profiles[String(rank)]={alternatives};
  }
  out.push(row(s,fingerprint,{target:'area',targetText:'',area:{type:'burst',value:5},areaSquare:true,areaTerrain:true,areaTerrainDamage:true,castChoice:{alternatives:types.map(k=>({key:k,sourceLabel:k[0].toUpperCase()+k.slice(1)}))},profiles}));
 }
 // 7. Ghostly Shift: sustained 1-minute resistance 2 (+1/+2) to all damage except force.
 for(const s of own(sources,excluded,'You gain resistance 2 to all damage (except force)')){
  const sys=s.system,said=/^<p>Your body becomes insubstantial as you partially phase out\. You gain resistance 2 to all damage \(except force\)\.<\/p>\s*<p>@UUID\[Compendium\.pf2e\.spell-effects\.Item\.Spell Effect: Ghostly Shift\]<\/p><hr \/><p><strong>Heightened \(\+2\)<\/strong> The resistance increases by 1\.<\/p>$/;
  if(!said.test(sys.description.value)||sys.time.value!=='1'||sys.duration.value!=='1 minute'||!sys.duration.sustained)throw Error('Unread ghostly shift '+s.id);
  const profiles={};
  for(let rank=sys.level.value;rank<=10;rank++){
   const steps=[{primitive:'effect.damage-defense',input:{recipient:'recipient',defenses:[{defense:'resistance',damageType:'all-damage',value:Math.ceil(rank/2),exceptTypes:['force']}],duration:{kind:'maximum',value:1,unit:'minute'}}}];
   checkProgram(steps,s.id,rank);profiles[String(rank)]=steps;
  }
  out.push(row(s,fingerprint,{rangeFt:0,rangeText:sys.range.value,target:'self',targetText:sys.target.value,profiles}));
 }
 return out;
}

export const degreeSave=(statistic,basic=false)=>({primitive:'check.roll',result:'save-degree',input:{kind:'save',statistic,actor:'recipient',basic}});
export const onDegree=(degree,then)=>({primitive:'composition.branch',input:{on:'save-degree',when:{degree},then}});
export const allRanks=(s,checkProgram,stepsAt)=>Object.fromEntries(Array.from({length:11-s.system.level.value},(_,i)=>s.system.level.value+i).map(rank=>{const steps=stepsAt(rank);checkProgram(steps,s.id,rank);return [String(rank),steps];}));

/** What a save leaves counts only between its target and the caster: a penalty
 * against them alone, a creature that can't be hostile to them (Charming Push),
 * or weaker saves against their emotion effects (Appeal to Authority). */
export function casterOnlyRows(sources,excluded,fingerprint,checkProgram){
 const link='<p>@UUID\\[[^\\]]+\\]<\\/p>\\s*';
 const push=new RegExp('^<p>[^.]+\\. The target must attempt a Will save\\.<\\/p><hr \\/><p><strong>Critical Success<\\/strong> The target is unaffected\\.<\\/p>\\s*<p><strong>Success<\\/strong> The target takes a [–-](\\d) circumstance penalty to attack (?:rolls )?and damage rolls against you\\.<\\/p>\\s*'+link+"<p><strong>Failure<\\/strong> The target can't use hostile actions against you\\.<\\/p>\\s*<p><strong>Critical Failure<\\/strong> The target is @UUID\\[[^\\]]+\\.Stunned\\]\\{Stunned (\\d)\\} and can't use hostile actions against you\\.<\\/p>$");
 const appeal=new RegExp("^<p>[^.]+\\. The target attempts a Will save\\.<\\/p><hr \\/><p><strong>Critical Success<\\/strong> The target is unaffected\\.<\\/p>\\s*<p><strong>Success<\\/strong> [^.]+\\. The target takes a [–-](\\d) status penalty to saves against your (emotion) effects, but can attempt another Will save at the end of each of its turns, ending the spell's effect on a success\\.<\\/p>\\s*<p><strong>Failure<\\/strong> [^.]+, taking a [–-](\\d) status penalty to saves against your emotion effects\\.<\\/p>\\s*<p><strong>Critical Failure<\\/strong> As failure, except the status penalty is [–-](\\d)\\.<\\/p>\\s*"+link+'<hr \\/><p><strong>Heightened \\((\\d)th\\)<\\/strong> You can target up to (\\d) creatures\\.<\\/p>$');
 const plain=sys=>sys.defense?.save?.statistic==='will'&&!sys.defense.save.basic&&sys.target.value==='1 creature'&&!sys.area&&!Object.keys(sys.damage??{}).length&&!sys.requirements&&!sys.duration.sustained;
 const against=(to,type,value,rounds,more={})=>({primitive:'effect.linked-condition',input:{recipient:'recipient',kind:'against-origin',to,type,value:-Number(value),rounds,...more}});
 const pushes=own(sources,excluded,"The target can't use hostile actions against you.").map(s=>{
  const sys=s.system,m=push.exec(sys.description.value);
  if(!m||!plain(sys)||sys.heightening||sys.duration.value!=='until the start of your next turn')throw Error('Unread caster-only spell '+s.id);
  const harmless={primitive:'condition.apply',input:{recipient:'recipient',conditionId:'native:charmed',name:'Charmed',value:null,duration:{value:1,unit:'round'}}};
  const profiles=allRanks(s,checkProgram,()=>[degreeSave('will'),
   onDegree('criticalFailure',[{primitive:'condition.apply',input:{recipient:'recipient',conditionId:'conditions:dfCMdR4wnpbYNTix',name:'Stunned',value:Number(m[2])}},harmless]),onDegree('failure',[harmless]),
   onDegree('success',[against('attacks-and-damage','circumstance',m[1],1)])]);
  return row(s,fingerprint,{target:'enemy',targetText:sys.target.value,profiles});
 });
 const appeals=own(sources,excluded,'status penalty to saves against your').map(s=>{
  const sys=s.system,m=appeal.exec(sys.description.value),levels=Object.entries(sys.heightening?.levels??{});
  if(!m||!plain(sys)||sys.duration.value!=='1 minute'||levels.length!==1||levels[0][0]!==m[5]||levels[0][1].target?.value!=='up to '+m[6]+' creatures')throw Error('Unread caster-only spell '+s.id);
  const [,success,effectTrait,failure,critical,rank,max]=m,weaker=(value,more)=>[against('saves','status',value,10,{effectTrait,...more})];
  const profiles=allRanks(s,checkProgram,()=>[degreeSave('will'),onDegree('criticalFailure',weaker(critical)),onDegree('failure',weaker(failure)),onDegree('success',weaker(success,{saveEachTurn:'will'}))]);
  return row(s,fingerprint,{target:'enemy',targetText:sys.target.value,profiles,targetHeightening:{rank:Number(rank),max:Number(max)}});
 });
 return [...pushes,...appeals];
}

/** Damage and a save whose worst result also stuns, with what the caster learns left to the story (Unsettling Perspective). */
export function learningDamageRows(sources,excluded,fingerprint,checkProgram){
 const said=/^<p>[^.]+\. The target takes (\d+)d(\d+) (\w+) damage and must attempt a Will save\.<\/p><hr \/><p><strong>Critical Success<\/strong> The creature takes no damage\.<\/p>\s*<p><strong>Success<\/strong> The creature takes half damage, and you gain [^.]+\.<\/p>\s*<p><strong>Failure<\/strong> The creature takes full damage, and you learn [^.]+\.<\/p>\s*<p><strong>Critical Failure<\/strong> As failure, except the creature takes double damage and is @UUID\[[^\]]+\.Stunned\]\{Stunned (\d)\}\. You can attempt a skill check to @UUID\[[^\]]+\.Recall Knowledge\] about the creature the next time you Refocus [^.]+\.<\/p><hr \/><p><strong>Heightened \(\+2\)<\/strong> The damage increases by (\d+)d(\d+)\.<\/p>$/;
 return own(sources,excluded,'the next time you Refocus to remember').map(s=>{
  const sys=s.system,m=said.exec(sys.description.value),base=sys.level.value;
  if(!m||m[2]!==m[6]||sys.target.value!=='1 creature'||sys.area||sys.defense?.save?.statistic!=='will'||sys.defense.save.basic||sys.duration.value||sys.heightening)throw Error('Unread learning damage '+s.id);
  const profiles=allRanks(s,checkProgram,rank=>{
   const hit=multiplier=>({primitive:'damage.combat-application',input:{recipient:'recipient',packets:[{formula:Number(m[1])+Math.floor((rank-base)/2)*Number(m[5])+'d'+m[2],type:m[3]}],multiplier,rounding:'whole-roll'}});
   return [degreeSave('will'),{primitive:'composition.branch',input:{on:'save-degree',branches:{criticalFailure:[hit(2),{primitive:'condition.apply',input:{recipient:'recipient',conditionId:'conditions:dfCMdR4wnpbYNTix',name:'Stunned',value:Number(m[4])}}],failure:[hit(1)],success:[hit(.5)],criticalSuccess:[]}}}];
  });
  return row(s,fingerprint,{target:'enemy',targetText:sys.target.value,profiles,manualFollowups:['What you learn about the creature, and the check after you Refocus, are told by the Game Master.']});
 });
}

/** Barriers raised from the ground, wider for each action spent: difficult
 * terrain until someone Interacts to clear a square (Earthworks). */
export function barrierRows(sources,excluded,fingerprint,checkProgram){
 const said=/^<p>[^.]+\. The ground in the area becomes difficult terrain\. The spell's area is a @Template\[burst\|distance:(\d+)\] if you spent 1 action to cast it, a @Template\[burst\|distance:(\d+)\] if you spent 2 actions, or a @Template\[burst\|distance:(\d+)\] if you spent 3 actions\. A creature can Interact to clear the barriers from one 5-foot square adjacent to it\.<\/p>\s*<hr \/>\s*<p><strong>Heightened \((\d)th\)<\/strong> You pull the barriers to float in the air, causing the spell to function as difficult terrain for flying creatures\.?<\/p>$/;
 return own(sources,excluded,'can Interact to clear the barriers').map(s=>{
  const sys=s.system,m=said.exec(sys.description.value);
  if(!m||sys.time.value!=='1 to 3'||sys.area||sys.defense||sys.target.value||sys.duration.value!=='1 minute'||sys.duration.sustained||sys.heightening||Object.keys(sys.damage??{}).length)throw Error('Unread barriers '+s.id);
  const profiles=allRanks(s,checkProgram,rank=>[{primitive:'effect.terrain-zone',input:{anchor:'cast-area',difficult:true,barriers:{clearedBy:'interact',fliers:rank>=Number(m[4])},duration:{value:10,unit:'round'}}}]);
  const [first,...others]=[1,2,3].map(cost=>({cost,rangeFt:Number.parseInt(sys.range.value),target:'area',targetText:'',traits:sys.traits.value,profiles,area:{type:'burst',value:Number(m[cost])},areaTerrain:true}));
  return row(s,fingerprint,{...first,actionCasts:[first,...others]});
 });
}

/** A condition its caster takes on alone: Invisible (Invisibility Cloak) or Quickened (Hasted Assault). */
export function selfConditionRows(sources,excluded,fingerprint,checkProgram){
 const alone=(s,at)=>{
  const sys=s.system;
  if(sys.range.value||sys.target.value||sys.area||sys.defense||sys.requirements||sys.heightening||Object.keys(sys.damage??{}).length||sys.duration.value!=='1 minute'||sys.duration.sustained)throw Error('Unread self condition '+s.id);
  return row(s,fingerprint,{rangeFt:0,rangeText:'',target:'self',targetText:'',profiles:allRanks(s,checkProgram,rank=>[{primitive:'condition.apply',input:{recipient:'recipient',...at(rank)}}]),directCondition:true});
 };
 const unseen=/^<p>You (?:become|wrap yourself in a [a-z ]+ that renders you) @UUID\[[^\]]+\.Invisible\], with the same restrictions as (?:the|a) 2nd-rank @UUID\[[^\]]+\.Invisibility\] spell\.<\/p>\s*<hr \/>\s*<p><strong>Heightened \((\d)th\)<\/strong> The duration increases to 10 minutes\.<\/p>\s*<p><strong>Heightened \((\d)th\)<\/strong> The duration increases to 1 hour\.<\/p>$/;
 const quick=/^<p>[^.]+\. You gain the @UUID\[[^\]]+\.Quickened\] condition and can use the extra action each round for only (Step|Stride|Strike) and (Step|Stride|Strike) actions\. As normal, you don't gain an action on the turn you cast this spell, but you do when you regain actions at the start of your next turn\.<\/p>$/;
 return [...own(sources,excluded,'with the same restrictions as').filter(s=>s.system.traits.value.includes('focus')).map(s=>{
  const m=unseen.exec(s.system.description.value);if(!m)throw Error('Unread self condition '+s.id);
  // Value 1 is the 2nd-rank spell's restriction: a hostile action ends it.
  return alone(s,rank=>({conditionId:'conditions:zJxUflt9np0q4yML',name:'Invisible',value:1,duration:{value:rank>=Number(m[2])?600:rank>=Number(m[1])?100:10,unit:'round'}}));
 }),...own(sources,excluded,'can use the extra action each round for only').map(s=>{
  const m=quick.exec(s.system.description.value);if(!m)throw Error('Unread self condition '+s.id);
  return alone(s,()=>({conditionId:'conditions:nlCjDvLMf2EkV2dl',name:'Quickened',value:null,extraActions:m.slice(1).map(a=>a.toLowerCase()),duration:{value:10,unit:'round'}}));
 })];
}

/** Resistance to damage from spells that adds to a stance's own, and lasts while the stance does (Conjurer's Countermeasure). */
export function spellShieldRows(sources,excluded,fingerprint,checkProgram){
 const said=/^<p>[^.]+\. You gain resistance (\d+) against damage from spells\.<\/p>\s*<p>The resistance from this spell is cumulative with that of @UUID\[[^\]]+\.(Arcane Cascade)\]\. If you're in Arcane Cascade stance when the duration of <em>[^<]+<\/em> expires, the spell's duration extends until Arcane Cascade ends\.<\/p><hr \/><p><strong>Heightened \(\+(\d)\)<\/strong> The resistance increases by (\d+)\.<\/p>\s*<p>@UUID\[[^\]]+\]<\/p>$/;
 return own(sources,excluded,'against damage from spells. ').concat(own(sources,excluded,'against damage from spells.</p>')).map(s=>{
  const sys=s.system,m=said.exec(sys.description.value);
  if(!m||sys.range.value||sys.target.value||sys.area||sys.defense||sys.duration.value!=='until the end of your next turn'||sys.duration.sustained)throw Error('Unread spell shield '+s.id);
  const profiles=allRanks(s,checkProgram,rank=>[{primitive:'effect.linked-condition',input:{recipient:'recipient',kind:'spell-shield',value:Number(m[1])+Math.floor((rank-sys.level.value)/Number(m[3]))*Number(m[4]),whileStance:m[2]}}]);
  return row(s,fingerprint,{rangeFt:0,rangeText:'',target:'self',targetText:'',profiles,linkedCondition:true});
 });
}

/** Area damage whose failed save calls for a second one, with its own results (Firework Blast). */
export function secondSaveRows(sources,excluded,fingerprint,checkProgram){
 const c=name=>'@UUID\\[[^\\]]+\\.'+name+'\\]';
 const said=new RegExp('^<p>[^.]+\\. The \\w+ deal (\\d+)d(\\d+) (\\w+) damage\\. Creatures that fail their saves must attempt an additional @Check\\[(fortitude|will)\\] save\\. Creatures that critically fail their saves take a -(\\d) circumstance penalty to this (Fortitude|Will) save\\.<\\/p>\\s*<p><strong>Success<\\/strong> The creature is unaffected\\.<\\/p>\\s*<p><strong>Failure<\\/strong> The creature is '+c('Blinded')+' and '+c('Deafened')+' for 1 round\\.<\\/p>\\s*<p><strong>Critical Failure<\\/strong> The creature is blinded for 1 round and '+c('Dazzled')+' and deafened for 1 minute\\.<\\/p>\\s*<hr \\/>\\s*<p><strong>Heightened \\(\\+1\\)<\\/strong> The damage increases by (\\d+)d(\\d+)\\.<\\/p>$');
 return [...sources.values()].filter(s=>s.type==='spell'&&s.parentId===null&&!excluded.has(s.id)&&(s.system?.description?.value??'').includes('must attempt an additional @Check')&&s.system.description.value.includes('take a -2 circumstance penalty to this')).map(s=>{
  const sys=s.system,m=said.exec(sys.description.value),packets=Object.entries(sys.damage??{}),[id,p]=packets[0]??[];
  if(!m||packets.length!==1||p.formula!==m[1]+'d'+m[2]||p.type!==m[3]||p.category!==null||m[2]!==m[8]||m[6].toLowerCase()!==m[4]||sys.heightening?.interval!==1||sys.heightening.damage?.[id]!==m[7]+'d'+m[8]||sys.defense?.save?.basic!==true||sys.area?.type!=='burst'||sys.duration.value||sys.target.value||sys.requirements)throw Error('Unread second save '+s.id);
  const condition=(conditionId,name,duration)=>({primitive:'condition.apply',input:{recipient:'recipient',conditionId,name,value:null,duration}}),round={value:1,unit:'round'},minute={value:10,unit:'round'};
  const blind=condition('conditions:XgEqL1kFApUbl5Z2','Blinded',round),deaf=d=>condition('conditions:9PR9y0bi4JPKnHPR','Deafened',d),dazzled=condition('conditions:TkIyaNPgTZFBCCuh','Dazzled',minute);
  const second=penalty=>[{primitive:'check.roll',result:'second-degree',input:{kind:'save',statistic:m[4],actor:'recipient',basic:false,...(penalty?{circumstancePenalty:penalty}:{})}},
   ...[['criticalFailure',[blind,dazzled,deaf(minute)]],['failure',[blind,deaf(round)]]].map(([degree,then])=>({primitive:'composition.branch',input:{on:'second-degree',when:{degree},then}}))];
  const hit=multiplier=>({primitive:'damage.combat-application',using:'shared-amount',input:{recipient:'recipient',type:m[3],multiplier,valueBinding:'prior-shared-roll'}});
  const profiles=allRanks(s,checkProgram,rank=>[{primitive:'check.roll',result:'shared-amount',input:{kind:'amount',actor:'origin',formula:Number(m[1])+(rank-sys.level.value)*Number(m[7])+'d'+m[2],rollPolicy:'shared-action'}},degreeSave(sys.defense.save.statistic,true),
   {primitive:'composition.branch',input:{on:'save-degree',branches:{criticalFailure:[hit(2),...second(Number(m[5]))],failure:[hit(1),...second()],success:[hit(.5)],criticalSuccess:[]}}}]);
  return row(s,fingerprint,{target:'area',targetText:'',profiles,area:{type:'burst',value:sys.area.value}});
 });
}

/** Damage that pays its caster only when it takes the target's last Hit Points (All-Encompassing Hunger). */
export function lethalTemporaryHpRows(sources,excluded,fingerprint,checkProgram){
 const said=/^<p>[^.]+\. The target takes (\d+)d(\d+) (\w+) damage, with a basic Fortitude save\. If the creature is reduced to 0 Hit Points, it dies, and you gain temporary Hit Points equal to the damage dealt\. These temporary Hit Points last for 1 minute\.<\/p><hr \/><p><strong>Heightened \(\+1\)<\/strong> The damage increases by (\d+)d(\d+)\.<\/p>$/;
 return own(sources,excluded,'it dies, and you gain temporary Hit Points equal to').map(s=>{
  const sys=s.system,m=said.exec(sys.description.value),packets=Object.entries(sys.damage??{}),[id,p]=packets[0]??[];
  // Dying at once at 0 Hit Points is what the death trait says of every such spell.
  if(!m||packets.length!==1||p.formula!==m[1]+'d'+m[2]||p.type!==m[3]||p.category!==null||m[2]!==m[5]||sys.heightening?.interval!==1||sys.heightening.damage?.[id]!==m[4]+'d'+m[5]||!sys.traits.value.includes('death')||sys.defense?.save?.statistic!=='fortitude'||sys.defense.save.basic!==true||sys.target.value!=='1 living creature'||sys.area||sys.duration.value||sys.requirements)throw Error('Unread lethal temporary Hit Points '+s.id);
  const profiles=allRanks(s,checkProgram,rank=>{
   const taken=multiplier=>[{primitive:'damage.combat-application',result:'settled',input:{recipient:'recipient',packets:[{formula:Number(m[1])+(rank-sys.level.value)*Number(m[4])+'d'+m[2],type:m[3]}],multiplier,rounding:'whole-roll'}},
    {primitive:'vitality.temporary-hp',using:'settled',input:{recipient:'origin',valueBinding:'prior-damage',when:'recipient-at-0-hp',duration:{value:1,unit:'minute'}}}];
   return [degreeSave('fortitude',true),{primitive:'composition.branch',input:{on:'save-degree',branches:{criticalFailure:taken(2),failure:taken(1),success:taken(.5),criticalSuccess:[]}}}];
  });
  return row(s,fingerprint,{target:'enemy',targetText:sys.target.value,profiles});
 });
}

/** A gaze of the caster's choice of energy, which lingers on whom they already hurt this turn (Vengeful Glare). */
export function chosenEnergyRows(sources,excluded,fingerprint,checkProgram){
 const said=/^<p>[^.]+\. The gaze deals (\d+)d(\d+) damage \(basic Fortitude save\)\. It deals your choice of (\w+) damage or (\w+) damage and gains the appropriate trait\. If you already dealt damage to the creature earlier this turn, it also takes (\d+) persistent damage of the gaze's type \([^)]*\)\[\w+,persistent\]\]\{[^}]*\} or [^)]*\)\[\w+,persistent\]\]\{[^}]*\}\)\.<\/p><hr \/><p><strong>Heightened \(\+1\)<\/strong> The initial damage increases by (\d+)d(\d+) and persistent damage by (\d+)\.<\/p>$/;
 return own(sources,excluded,'If you already dealt damage to the creature earlier this turn').map(s=>{
  const sys=s.system,m=said.exec(sys.description.value),overlays=Object.values(sys.overlays??{}),types=m?[m[3],m[4]]:[];
  const agrees=type=>overlays.some(o=>{const [[id,p]=[],...rest]=Object.entries(o.system.damage??{});return !rest.length&&p?.type===type&&p.formula===m[1]+'d'+m[2]&&p.category===null&&o.system.heightening?.interval===1&&o.system.heightening.damage?.[id]===m[6]+'d'+m[7]&&o.system.traits.value.includes(type);});
  if(!m||m[2]!==m[7]||overlays.length!==2||!types.every(agrees)||sys.defense?.save?.statistic!=='fortitude'||sys.defense.save.basic!==true||sys.area||sys.duration.value||sys.requirements||Object.keys(sys.damage??{}).length||sys.heightening)throw Error('Unread chosen energy '+s.id);
  const profiles={};
  for(let rank=sys.level.value;rank<=10;rank++){
   const raised=rank-sys.level.value,lasting=Number(m[5])+raised*Number(m[8]);
   profiles[String(rank)]={alternatives:Object.fromEntries(types.map(type=>{
    const hit=multiplier=>[{primitive:'damage.combat-application',input:{recipient:'recipient',packets:[{formula:Number(m[1])+raised*Number(m[6])+'d'+m[2],type}],multiplier,rounding:'whole-roll',persistent:[{formula:String(Math.max(1,Math.floor(lasting*multiplier))),type,when:'already-dealt-damage'}]}}];
    const steps=[degreeSave('fortitude',true),{primitive:'composition.branch',input:{on:'save-degree',branches:{criticalFailure:hit(2),failure:hit(1),success:hit(.5),criticalSuccess:[]}}}];
    checkProgram(steps,s.id,rank);return [type,steps];
   }))};
  }
  return row(s,fingerprint,{target:'enemy',targetText:sys.target.value,castChoice:{alternatives:types.map(type=>({key:type,sourceLabel:type[0].toUpperCase()+type.slice(1)})),addsTrait:true},profiles});
 });
}

/** A melee spell attack that goes on hurting its target for each spell they cast (Rend Magic). */
export function castWoundRows(sources,excluded,fingerprint,checkProgram){
 const said=/^<p>[^.]+\. Make a melee spell attack against the target's AC\. If it hits, the target takes (\d+)d(\d+) (\w+) damage, then takes @Damage\[\(ceil\(@item\.rank\/2\)-1\)d(\d+)\[(\w+)\]\] damage each time it Casts a Spell for 1 minute; on a critical hit, double the initial damage and the damage when the target casts spells\. This spell ends immediately if the target ends its turn without Casting a Spell\.<\/p><hr \/><p><strong>Heightened \(\+2\)<\/strong> The initial \w+ damage increases by (\d+)d(\d+), and the \w+ damage taken whenever the target casts a spell increases by 1d(\d+)\.<\/p>$/;
 return own(sources,excluded,'damage each time it Casts a Spell for 1 minute').map(s=>{
  const sys=s.system,m=said.exec(sys.description.value),packets=Object.entries(sys.damage??{}),[id,p]=packets[0]??[];
  if(!m||packets.length!==1||p.formula!==m[1]+'d'+m[2]||p.type!==m[3]||p.category!==null||m[5]!==m[3]||m[7]!==m[2]||m[8]!==m[4]||sys.heightening?.interval!==2||sys.heightening.damage?.[id]!==m[6]+'d'+m[7]||sys.defense||sys.area||sys.range.value!=='touch'||sys.target.value!=='1 creature'||sys.requirements||!sys.traits.value.includes('attack'))throw Error('Unread cast wound '+s.id);
  const profiles=allRanks(s,checkProgram,rank=>{
   const hit=multiplier=>[{primitive:'damage.combat-application',input:{recipient:'recipient',packets:[{formula:Number(m[1])+Math.floor((rank-sys.level.value)/2)*Number(m[6])+'d'+m[2],type:m[3]}],multiplier,rounding:'whole-roll'}},
    {primitive:'effect.linked-condition',input:{recipient:'recipient',kind:'cast-wound',formula:Math.ceil(rank/2)-1+'d'+m[4],type:m[5],multiplier,rounds:10}}];
   return [{primitive:'check.roll',result:'attack-degree',input:{kind:'attack',statistic:'spell-attack',actor:'origin',rangeMode:'melee'}},{primitive:'composition.branch',input:{on:'attack-degree',branches:{criticalFailure:[],failure:[],success:hit(1),criticalSuccess:hit(2)}}}];
  });
  return row(s,fingerprint,{rangeFt:5,rangeText:'touch',target:'enemy',targetText:sys.target.value,profiles,manualFollowups:['A spell the target casts as a reaction on another turn does not hurt it by itself.']});
 });
}
