// Classify source language by its mechanical function, not by whether the
// primitive translator happened to recognize it. Preserve unknown text.
// Narrative never creates a primitive, and a failed parse never proves flavor.
const ruleSignals=/@(?:UUID|Check|Damage|Template|Localize)\[|[0-9]|\b(?:if|unless|until|when|whenever|while|after|before|during|only|except|without|within|per|each|every|must|may|can|cannot|can't|not|never|always|immune|immunity|resistance|resistant|weakness|damage|heal(?:s|ing|ed)?|restores?|regains?|save|saving throw|check|DC|turn|round|minute|hour|action|reaction|condition|bonus|penalty|rank|level|range|area|targeting|trait|duration|concealed|hidden|undetected|invisible|frightened|sickened|stunned|slowed|grabbed|restrained|off-guard|dazzled|blinded|deafened|prone|fleeing|confused|controlled|paralyzed|unconscious|dying|wounded|doomed|drained|clumsy|enfeebled|stupefied|fatigued|persistent|speed|movement|strike|stride|dismiss|sustain|counteract|hit points|attacks?|breathes?|senses?|vision|audible|visible|weight|height|size|cost|charges?|slots?|frequency|requirements?|instead|additional|extra|equal|increase|decrease|reduce|prevent|ignore)\b/i;
const reviewed=new Set([
 'These blades come in a variety of shapes and styles, but they are typically 2 feet long.',
 'The rapier is a long and thin piercing blade with a basket hilt. It is prized among many as a dueling weapon.',
 'The target is overtaken with uncontrollable laughter.',
 'The target is plagued with uncontrollable laughter.',
 'You plant fear in the target.',
 'To the target, your words are honey and your visage seems bathed in a dreamy haze.',
 "You grace the target's mind, boosting its mental defenses and healing its wounds."
]);
export function descriptiveLead(text){
 // Opening nonfinite adjuncts usually express the concept or imagery.
 // Reject explicit rule signals and subordinate clauses; require a real
 // independent mechanical remainder in the calling parser.
 const m=/^([^,;]{3,180})[,;]\s+((?:the target|the creature|each creature|each target|the monster|you|it|they)\s+.+)$/i.exec(text);
 if(!m)return null;
 const lead=m[1].trim();
 const conceptual=/^(?:[\p{L}'’-]+(?:ed|ing)|[A-Z][\p{L}'’-]*\s+(?:in|of|with|through))\s+[\p{L}\s'’-]+$/iu.test(lead);
 const reviewedSentence=reviewed.has(lead+'.');
 if(!reviewedSentence&&(!conceptual||ruleSignals.test(lead)))return null;
 return {prefix:lead,remainder:m[2][0].toUpperCase()+m[2].slice(1),offset:text.indexOf(m[2],m[1].length)};
}
export function descriptiveSentence(text,scope={}){
 if(scope.degree||scope.heightened||scope.section||scope.list)return false;
 if(reviewed.has(text))return true;
 // Positive evidence of visual/material/aesthetic description. Absence
 // of keywords alone is insufficient to classify arbitrary rules prose.
 if(ruleSignals.test(text)||/[<>{}\[\]]/.test(text))return false;
 return /^(?:The|This|These|A|An) [\p{L}\s'’-]{1,65} (?:is|are|looks?|appears?|resembles?|shimmers?|glitters?|gleams?) (?:[a-z]+ly )?(?:beautiful|ornate|elegant|strange|strangely|plain|decorative|colorful|colourful|rustic|weathered|polished|intricate|eerie|mysterious|made of [\p{L}\s'’-]+|decorated with [\p{L}\s'’-]+)\.$/iu.test(text);
}
