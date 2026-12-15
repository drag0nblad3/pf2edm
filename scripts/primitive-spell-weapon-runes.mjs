/** Temporary fundamental runes on one weapon wielded by a willing recipient,
 * from the published text and its rank-keyed heightened entries. */
export function weaponRuneProgramRow(s,review,{cantrip,focus,traits,cost,rangeFt,attack,baseRank},requireThat,checkProgram){
 const sys=s.system,text=(sys.description?.value??'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
 const names={'+1 striking':[1,1],'+2 greater striking':[2,2],'+3 major striking':[3,3]},tiers=[[baseRank,'+1 striking']];
 const base=/The target becomes a \+1 striking weapon/.test(text);
 for(const m of text.matchAll(/Heightened \((\d+)(?:st|nd|rd|th)\) The weapon is (\+\d (?:greater |major )?striking) ?\./g))tiers.push([Number(m[1]),m[2]]);
 requireThat(review.target==='ally'&&review.weaponRunes===true&&base&&tiers.length===3&&tiers.every(([,n])=>names[n])&&!cantrip&&!focus&&sys.range.value==='touch'&&sys.target.value==='1 weapon that is unattended or wielded by a willing creature'&&!attack&&!sys.defense&&!sys.area&&!sys.requirements&&!Object.keys(sys.damage??{}).length&&cost===2&&
  sys.duration?.value==='1 minute'&&!sys.duration.sustained&&!sys.heightening&&!Object.keys(sys.overlays??{}).length&&!review.dependencies?.length,'Unsupported weapon rune source');
 const profiles={};
 for(let rank=baseRank;rank<=10;rank++){
  const [potency,striking]=names[tiers.filter(([from])=>rank>=from).at(-1)[1]];
  const steps=[{primitive:'effect.weapon-rune-upgrade',input:{recipient:'recipient',potency,striking,durationRounds:10,expires:'origin-turn-start'}}];
  checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
 }
 return {sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank,cost,rangeFt,rangeText:'touch',cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,weaponChoice:'recipient-wielded-weapon',profiles};
}
/** A spell attack that hurls the caster's held melee weapon and deals that
 * weapon's melee Strike damage (Hand of the Apprentice). The published row
 * is the attack and an empty degree table; the runtime lowers the chosen
 * weapon's damage and critical specialization into existing leaves
 * (src/lib/rules/integration/weaponStrikeProgram.ts). */
export function weaponStrikeProgramRow(s,review,{cantrip,focus,traits,cost,rangeFt,attack,baseRank},requireThat,checkProgram){
 const sys=s.system,text=(sys.description?.value??'').replace(/<[^>]+>/g,' ').replace(/\s+/g,' ');
 requireThat(review.target==='enemy'&&review.weaponStrike==='spellcasting'&&attack&&focus&&!cantrip&&cost===1&&sys.target.value==='1 creature'&&sys.range.value===rangeFt+' feet'&&
  !sys.defense&&!sys.area&&!sys.requirements&&!Object.keys(sys.damage??{}).length&&!sys.heightening&&!sys.duration?.value&&!Object.keys(sys.overlays??{}).length&&
  text.includes('You hurl a held melee weapon with which you are trained at the target, making a spell attack roll.')&&
  text.includes("you deal the weapon's damage as if you had hit with a melee Strike, but adding your spellcasting ability modifier to damage, rather than your Strength modifier")&&
  text.includes("On a critical success, you deal double damage, and you add the weapon's critical specialization effect.")&&review.dependencies?.length===1,'Unsupported weapon Strike spell source');
 const profiles={};
 for(let rank=baseRank;rank<=10;rank++){
  const steps=[{primitive:'check.roll',result:'attack-degree',input:{kind:'attack',statistic:'spell-attack',actor:'origin',rangeMode:'ranged',reduceCircumstanceAC:0}},
   {primitive:'composition.branch',input:{on:'attack-degree',branches:{criticalFailure:[],failure:[],success:[],criticalSuccess:[]}}}];
  checkProgram(steps,review.sourceId,rank);profiles[String(rank)]=steps;
 }
 return {sourceId:s.id,sourceFingerprint:review.sourceFingerprint,name:s.name,publication:s.publication.title,baseRank,cost,rangeFt,cantrip,focus,traits,traditions:sys.traits.traditions,target:review.target,targetText:sys.target.value,weaponChoice:'origin-held-weapon',weaponStrike:review.weaponStrike,profiles};
}
