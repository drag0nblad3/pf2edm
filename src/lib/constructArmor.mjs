// Only recognize the retained, explicit published Construct Armor rule. Do not infer Hardness from the construct trait.
export function getConstructArmor(target) {
  if (target.constructArmorBroken) return undefined;
  const ability=target.referenceAbilities?.find(a=>a.action==='passive'&&/^Construct Armor \(Hardness [1-9]\d*\)$/i.test(a.name));
  const ac=target.rawRules?.system?.attributes?.ac;
  const hardness=/\(Hardness ([1-9]\d*)\)$/i.exec(ability?.name??'');
  const broken=/^\((\d+) when broken\);\s*construct armor$/i.exec(ac?.details??'');
  if (!hardness||!broken||!Number.isFinite(ac?.value))return undefined;
  if (!/\b(?:less|fewer) than half its Hit Points\b/i.test(ability.text)||!/\bbeing damaged by a critical hit\b/i.test(ability.text))return undefined;
  const acLoss=ac.value-Number(broken[1]);
  if(acLoss<=0)return undefined;
  return {hardness:Number(hardness[1]),acLoss};
}

export function resolveConstructArmor(target, incoming, criticalHit=false) {
  const armor=getConstructArmor(target);
  const damage=Math.max(0,incoming-(armor?.hardness??0));
  const remainingHp=Math.max(0,target.currentHp-Math.max(0,damage-target.tempHp));
  const breaks=Boolean(armor&&damage>0&&(criticalHit||remainingHp<target.maxHp/2));
  return {damage,absorbed:Math.max(0,incoming-damage),breaks,ac:target.ac-(breaks?armor.acLoss:0)};
}
