// Closed grammar for a drink that tries to counteract what ails the drinker.
// Each row is one whole published sentence that states its rank and modifier.
const cap=word=>word[0].toUpperCase()+word.slice(1);
const nth='([1-9])(?:st|nd|rd|th)-rank',roll='\\[\\[/r 1d20\\+([1-9][0-9]*) #counteract\\]\\]\\{\\+';
const counter=(rank,modifier,conditions,rest)=>[{id:'counteract',type:'item.counteract',data:{target:'drinker',rank:Number(rank),modifier:Number(modifier),conditions:conditions.map(cap),...rest}}];
const rows=[
 [`when you drink this elixir, it attempts to counteract each effect that's inflicting the (clumsy) or (enfeebled) condition on you, using an? ${nth} counteract and an? ${roll}\\4 counteract modifier\\}`,
  ([,a,b,rank,modifier])=>counter(rank,modifier,[a,b])],
 [`when you drink this elixir, the elixir attempts to counteract at ${nth} and has an? ${roll}\\2\\} counteract modifier each effect on you that has the (emotion) trait or is inflicting the (stupefied) condition on you, using the listed counteract rank and modifier`,
  ([,rank,modifier,trait,condition])=>counter(rank,modifier,[condition],{effectTraits:[trait]})],
].map(([source,build])=>[new RegExp('^'+source+'$'),build]);
/** @param {string} sentence Normalized text. @returns {any[]|undefined} */
export function counteractEffects(sentence){
 for(const [pattern,build] of rows){const match=pattern.exec(sentence);if(match)return build(match);}
}
