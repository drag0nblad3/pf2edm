// Description coverage for default-on owned sources. Foundry rule elements are
// often a partial encoding: the rest of a feat can live only in its text (or in
// Notes players apply by hand). A source counts as fully automated only when
// every mechanical sentence of its published description is claimed by one of
// its rule elements. Unclaimed mechanical sentences hold it at partial.
// Conservative by design: a false alarm keeps a source at partial; it never
// promotes one.

const CONDITIONS='blinded|clumsy|concealed|confused|controlled|dazzled|deafened|doomed|drained|dying|encumbered|enfeebled|fascinated|fatigued|fleeing|frightened|grabbed|hidden|immobilized|invisible|observed|off-guard|paralyzed|persistent damage|petrified|prone|quickened|restrained|sickened|slowed|stunned|stupefied|unconscious|undetected|unnoticed|wounded';
const MECHANICAL=new RegExp('\\b('+CONDITIONS+'|bonus|penalty|damage|resistance|weakness|immun\\w*|DC|checks?|saves?|saving throws?|Strikes?|attacks?|actions?|reactions?|trained|untrained|expert|master|legendary|proficien\\w*|Speed|feet|reduce\\w*|increase\\w*|instead|gain\\w*|cannot|roll\\w*|once per|per day|hours?|minutes?|rounds?|turns?|spells?|cast\\w*|Hit Points|HP|flank\\w*|\\d+d\\d+|d\\d+s?)\\b|can\'t','i');

export function descriptionText(html){
  return String(html??'')
    .replace(/@UUID\[[^\]]*\]\{([^}]*)\}/g,'$1')
    .replace(/@UUID\[[^\]]*?([^.\]]+)\]/g,'$1')
    .replace(/@(Check|Damage|Template|Localize)\[[^\]]*\](\{([^}]*)\})?/g,(_,k,__,label)=>label??('['+k.toLowerCase()+']'))
    .replace(/<hr\s*\/?>/gi,'\n').replace(/<\/(p|li|h\d)>/gi,'\n').replace(/<[^>]+>/g,' ')
    .replace(/&nbsp;/g,' ').replace(/&amp;/g,'&').replace(/[ \t]+/g,' ');
}
export function mechanicalSentences(html){
  return descriptionText(html).split(/\n+|(?<=[.!?])\s+(?=[A-Z@(])/).map(s=>s.trim()).filter(s=>s&&MECHANICAL.test(s));
}

const tail=uuid=>String(uuid??'').split('.').pop()?.trim().toLowerCase();
/** Which sentences each supported element encodes. Patterns are narrow on
 * purpose: they describe what the element actually does. */
function claims(rule,source){
  const k=rule.key;
  if(k==='FlatModifier')return [/\b(bonus|penalty)\b/i];
  if(k==='AdjustDegreeOfSuccess')return [/(critical )?(success|failure) instead|degree of success/i];
  if(k==='DamageDice')return [/\bd\d+s? instead of d\d+s?\b/i];
  if(k==='Resistance')return [/\bresistance\b/i];
  if(k==='Weakness')return [/\bweakness\b/i];
  if(k==='EphemeralEffect'||k==='ActiveEffectLike'&&String(rule.path).includes('offGuardable'))return [/\boff-guard\b/i,/\bflank\w*\b/i];
  if(k==='GrantItem'){const name=tail(rule.uuid);return name?[new RegExp('\\bgain\\w*\\b.*\\b'+name.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'\\b','i')]:[];}
  return [];
}
/** Class-feature proficiency increases are applied by native level-up
 * progression on the sheet, not by rule elements. */
const PROGRESSION=/proficiency ranks? (for|in) .* increases? to (trained|expert|master|legendary)/i;

export function textCoverage(source){
  const html=source?.system?.description?.value;
  if(typeof html!=='string')return {status:'source-unavailable',uncovered:[]};
  const patterns=(source.system.rules??[]).filter(r=>r.ignored!==true).flatMap(r=>claims(r,source));
  const progression=source.pack==='class-features';
  const uncovered=mechanicalSentences(html).filter(s=>!patterns.some(p=>p.test(s))&&!(progression&&PROGRESSION.test(s)));
  return {status:uncovered.length?'uncovered':'covered',uncovered};
}
