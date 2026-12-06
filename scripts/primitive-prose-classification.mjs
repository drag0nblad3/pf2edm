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
 // Applicability and comparative qualifiers are mechanical even without
 // numerical values. Reject independent semicolon clauses unless reviewed.
 if(/^(?:regardless|provided|providing|unlike|like|even|subject to|depending|assuming|as long as|in addition|in place|in lieu|instead|except|following)\b/i.test(lead)||/\b(?:outcome|result|whether|counts as|treated as|Grab|Grapple|Escape|Impersonate|Deception|casting|bypasses|bypass|teleportation)\b/i.test(lead))return null;
 const reviewedSentence=reviewed.has(lead+'.');
 if(text[m[1].length]===';'&&!reviewedSentence)return null;
 if(!reviewedSentence&&(!conceptual||ruleSignals.test(lead)||capabilitySignals.test(lead)))return null;
 return {prefix:lead,remainder:m[2][0].toUpperCase()+m[2].slice(1),offset:text.indexOf(m[2],m[1].length)};
}
// Positive discourse signals: provenance, social reputation, appearance,
// sensory imagery, and figurative conceptual framing. These categories
// are independent of particular item or spell names.
const lorePatterns=[
 /^(?:According to (?:legend|folklore|tradition|myth|local tales)|Legend has it that|Stories tell of|It is said that|Some believe that|Many believe that|Scholars believe that)\b/i,
 /^(?:The|This|These|Such|Many|Most|Some|A|An) .{1,100}\b(?:is|are|was|were) (?:traditionally |historically |widely |especially )?(?:prized|revered|celebrated|renowned|famous|notorious|popular|favored|cherished|associated with|named after|inspired by|fashioned from|crafted from|adorned with|engraved with|embroidered with|painted|carved from)\b/i,
 /^(?:The|This|These|A|An) .{1,100}\b(?:originated in|dates? back to|takes? its name from|owes? its name to|symbolizes?|represents?|commemorates?)\b/i,
 /^(?:The|This|These|A|An) .{1,100}\b(?:smells? of|smells? like|resembles?|looks? like|glimmers?|glows?|shimmers?|sparkles?|gleams?)\b/i,
 /^(?:The|This|These|A|An) .{1,100}\b(?:is|are) (?:a |an )?(?:ornate|beautiful|elegant|intricate|decorative|weathered|rustic|colorful|colourful|polished|elaborate|delicate|finely crafted|finely wrought)\b/i,
 /^(?:You|The caster) (?:conjure|summon|channel|invoke|weave|call forth|draw upon|infuse|surround|envelop) (?:a |an |the )?(?:swirling|shimmering|spectral|ethereal|otherworldly|glittering|radiant|shadowy|mystical|eldritch|faint|brilliant) .{1,130}$/i
];
 // These verbs can declare meaningful capabilities without a number,
 // even within otherwise descriptive prose. Do not suppress them.
const capabilitySignals=/\b(?:allow(?:s|ed|ing)?|enable(?:s|d)?|grant(?:s|ed|ing)?|provide(?:s|d)?|require(?:s|d)?|cause(?:s|d)?|force(?:s|d)?|deal(?:s|t)?|take(?:s)?|gain(?:s|ed)?|lose(?:s|lost)?|remove(?:s|d)?|apply|applies|become(?:s)?|transform(?:s|ed)?|teleport(?:s|ed)?|move(?:s|d)?|push(?:es|ed)?|pull(?:s|ed)?|block(?:s|ed)?|protect(?:s|ed)?|detect(?:s|ed)?|reveal(?:s|ed)?|conceal(?:s|ed)?|create(?:s|d)?|summon(?:s|ed)?|cast(?:s)?|activate(?:s|d)?|wield(?:s|ed)?|throw(?:s|n)?|fly|flies|swim(?:s)?|burrow(?:s)?|climb(?:s)?|speak(?:s)?|understand(?:s)?|hear(?:s)?|see(?:s)?|touch(?:es)?|carry|carries|hold(?:s)?|contain(?:s)?|store(?:s)?|fit(?:s)?|consume(?:s)?|expend(?:s)?|destroy(?:s)?|break(?:s)?|end(?:s)?|expire(?:s)?|last(?:s)?|function(?:s)?|counts? as|treated as)\b/i;
export function descriptiveSentence(text,scope={}){
 if(scope.degree||scope.heightened||scope.section||scope.list)return false;
 if(reviewed.has(text))return true;
 // Positive evidence of visual/material/aesthetic description. Absence
 // of keywords alone is insufficient to classify arbitrary rules prose.
 if(ruleSignals.test(text)||capabilitySignals.test(text)||/[<>{}\[\]]/.test(text))return false;
 if(text.length<=450&&lorePatterns.some(p=>p.test(text)))return true;
 return /^(?:The|This|These|A|An) [\p{L}\s'’-]{1,65} (?:is|are|looks?|appears?|resembles?|shimmers?|glitters?|gleams?) (?:[a-z]+ly )?(?:beautiful|ornate|elegant|strange|strangely|plain|decorative|colorful|colourful|rustic|weathered|polished|intricate|eerie|mysterious|made of [\p{L}\s'’-]+|decorated with [\p{L}\s'’-]+)\.$/iu.test(text);
}
