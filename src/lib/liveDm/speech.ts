/** How somebody talks, whatever the scene is about. Each setting becomes a concrete instruction, because a model told only "gruff" still makes speeches. */
const LENGTH={
  clipped:'a few words at a time, often not a full sentence; 8 words at most',
  brief:'one short sentence, two at most; about 15 words',
  average:'one to three sentences; about 30 words',
  talkative:'runs on, up to 60 words, but lets others get a word in',
} as const;
const STYLE={
  blunt:'says it straight, no comparisons',
  plain:'everyday words, no comparisons',
  formal:'correct and careful, no comparisons',
  technical:'talks in the terms of their trade, no comparisons',
  colourful:'may use one vivid comparison in a reply, never two',
} as const;
const OPENNESS={
  open:'answers what was asked',
  guarded:'answers the least they can and says so',
  evasive:'changes the subject or asks something back',
} as const;
const MOOD={cold:'cold',even:'even-tempered',warm:'warm',nervous:'on edge',cheerful:'cheerful',sour:'sour',deadpan:'deadpan'} as const;

export interface Speech {
  length:keyof typeof LENGTH;style:keyof typeof STYLE;openness:keyof typeof OPENNESS;mood:keyof typeof MOOD;
  /** One habit, used now and then. */quirk?:string;
  /** One or two lines they might say, to set the sound. */sample?:string[];
}
const OPTIONS={length:LENGTH,style:STYLE,openness:OPENNESS,mood:MOOD} as const;
export const speechErrors=(s:Speech):string[]=>Object.entries(OPTIONS).flatMap(([k,v])=>Object.hasOwn(v,String(s[k as keyof typeof OPTIONS]))?[]:[`speech.${k} must be one of ${Object.keys(v).join(', ')}.`]);
/** Somebody with no settings talks briefly and plainly, so colour is a choice and never the default. */
export const PLAIN:Speech={length:'brief',style:'plain',openness:'open',mood:'even'};
export function speechLine(s:Speech=PLAIN):string {
  return `Speaks: ${LENGTH[s.length]}. ${STYLE[s.style]}; ${OPENNESS[s.openness]}; ${MOOD[s.mood]}.${s.quirk?` Habit, at most once every few replies: ${s.quirk}`:''}${s.sample?.length?` Sounds like (do not reuse): ${s.sample.map(x=>`"${x}"`).join(' ')}`:''}`;
}
/** A manner for whoever the DM invents next. It changes from turn to turn, so strangers do not all sound alike. */
export function strangerSpeech(turn:number):Speech {
  const lengths=['brief','clipped','average','brief','clipped','talkative'] as const,styles=['plain','blunt','technical','plain','formal'] as const,open=['open','guarded','open','evasive'] as const,moods=['sour','cheerful','even','nervous','deadpan','warm','cold'] as const;
  return {length:lengths[turn%6],style:styles[turn%5],openness:open[turn%4],mood:moods[turn%7]};
}
export const SPEECH_RULES=`HOW PEOPLE TALK
- Each person has a "Speaks" line. Keep to it in every scene and mood; it outranks the tone of the campaign. Fear, anger or joy changes what they say and how steady they are, not how wordy or poetic they are.
- Most people talk plainly. No speeches, no wise sayings, no closing lines that sound written. Figures of speech are only for those whose line allows them.
- People may answer with one word, a gesture or silence, interrupt, or misunderstand. Not everyone present speaks in every reply.
- A habit used every time is a tic. Use it rarely, and do not give it to anyone else.
- Narration is plain and concrete too: one or two telling details, at most one comparison in a reply.
- If your earlier replies broke these rules, do not copy them.`;
