import {readFileSync,writeFileSync} from 'node:fs';
const root=new URL('../',import.meta.url);
const read=(path)=>readFileSync(new URL(path,root),'utf8');
const rows=(pack)=>read('data/pf2e-source/'+pack+'-001.jsonl').trim().split('\n').map(JSON.parse);
const byId=(a,b)=>a.id.localeCompare(b.id);
const revision=JSON.parse(read('data/pf2e-source/manifest.json')).revision;
const ancestries=rows('ancestries').map(r=>({id:r.id,name:r.name,size:r.system.size,hp:r.system.hp,speed:r.system.speed,reach:r.system.reach,vision:r.system.vision,traits:r.system.traits?.value??[],languages:r.system.languages?.value??[],additionalLanguages:r.system.additionalLanguages?.value??[],additionalLanguageCount:r.system.additionalLanguages?.count??0})).sort(byId);
const featureRows=rows('class-features');
// Resolve the published class grant reference, not a guessed feature name.
// Name-form UUIDs are a source archive identity boundary and must be unique.
const criticalGrants=(g)=>{
 const matches=featureRows.filter(x=>g.uuid==='Compendium.pf2e.classfeatures.Item.'+x.sourceId||g.uuid==='Compendium.pf2e.classfeatures.Item.'+x.name);
 if(matches.length!==1)return [];
 const source=matches[0];
 return (source.system.rules??[]).filter(r=>r.key==='CriticalSpecialization').map(r=>({sourceId:source.id,predicate:r.predicate??[]}));
};
const rankRows=(source)=>Object.entries(source?.system.subfeatures?.proficiencies??{}).flatMap(([selector,p])=>p&&Number.isInteger(p.rank)&&p.rank>=0&&p.rank<=4&&Object.keys(p).every(k=>k==='rank'||k==='attribute')?[{selector,rank:p.rank*2}]:[]).sort((a,b)=>a.selector.localeCompare(b.selector));
const acquisition=(g)=>{
 const matches=featureRows.filter(x=>g.uuid==='Compendium.pf2e.classfeatures.Item.'+x.sourceId||g.uuid==='Compendium.pf2e.classfeatures.Item.'+x.name);
 if(matches.length!==1)return null;
 const source=matches[0],rules=source.system.rules??[];
 return {sourceId:source.id,proficiencies:rankRows(source),choices:rules.flatMap((r,index)=>r.key==='ChoiceSet'?[{index,flag:r.flag??null,prompt:r.prompt??null}]:[]),grants:rules.flatMap((r,index)=>r.key==='GrantItem'?[{index,uuid:r.uuid??null}]:[])};
};
const classes=rows('classes').map(r=>({id:r.id,name:r.name,hp:r.system.hp,attacks:r.system.attacks,defenses:r.system.defenses,perception:r.system.perception,savingThrows:r.system.savingThrows,spellcasting:r.system.spellcasting,advancement:Object.fromEntries(['ancestryFeatLevels','classFeatLevels','generalFeatLevels','skillFeatLevels','skillIncreaseLevels'].map(k=>[k,r.system[k]?.value??[]])),grants:Object.entries(r.system.items??{}).map(([key,g])=>({key,name:g.name,level:g.level,uuid:g.uuid,critical:criticalGrants(g),acquisition:acquisition(g)})).sort((a,b)=>a.key.localeCompare(b.key))})).sort(byId);
const heritages=rows('heritages').map(r=>({
 id:r.id,name:r.name,ancestry:r.system.ancestry?.slug??null,
 traits:r.system.traits?.value??[],
 countsAs:(r.system.rules??[]).filter(x=>x.key==='ActiveEffectLike'&&x.path==='system.details.ancestry.countsAs'&&x.mode==='add'&&typeof x.value==='string'&&!(x.predicate?.length)).map(x=>x.value),
 resistances:(r.system.rules??[]).filter(x=>x.key==='Resistance'&&Object.keys(x).every(k=>['key','type','value'].includes(k))&&typeof x.type==='string'&&/^[a-z-]+$/.test(x.type)&&(Number.isSafeInteger(x.value)||['max(1,floor(@actor.level/2))','floor(@actor.level/2)'].includes(x.value))).map(x=>({type:x.type,value:x.value})),
 extraLanguageCount:(r.system.rules??[]).filter(x=>x.key==='ActiveEffectLike'&&x.path==='system.build.languages.max'&&x.mode==='add'&&Number.isSafeInteger(x.value)&&!(x.predicate?.length)).reduce((sum,x)=>sum+x.value,0),
 senses:(r.system.rules??[]).filter(x=>x.key==='Sense'&&['darkvision','low-light-vision'].includes(x.selector)).map(x=>({selector:x.selector,predicate:x.predicate??[]}))
})).sort(byId);
// Resolve literal actor flag maps exported by a subclass feature. Do not
// interpret arbitrary expressions, predicates or non-class-feature UUIDs.
const subclassGrantFlags=featureRows.flatMap(owner=>(owner.system.rules??[]).flatMap((rule,index)=>{
 if(rule.key!=='ActiveEffectLike'||rule.mode!=='override'||!['flags.system.cleric','flags.system.alchemist'].includes(rule.path)||rule.predicate?.length||!rule.value||typeof rule.value!=='object'||Array.isArray(rule.value))return [];
 return Object.entries(rule.value).flatMap(([flag,uuid])=>{
   if(typeof uuid!=='string')return [];
   const hits=featureRows.filter(x=>uuid==='Compendium.pf2e.classfeatures.Item.'+x.sourceId||uuid==='Compendium.pf2e.classfeatures.Item.'+x.name);
   if(hits.length!==1)return [];
   const child=hits[0],rules=child.system.rules??[];
   return [{ownerId:owner.id,ownerName:owner.name,ruleIndex:index,uuid:'{actor|'+rule.path+'.'+flag+'}',childId:child.id,childName:child.name,
     proficiencies:rankRows(child),childBook:child.publication.title,childLevel:child.system.level?.value??null,actionType:child.system.actionType?.value??null,
     hasChoices:rules.some(r=>r.key==='ChoiceSet'),hasGrants:rules.some(r=>r.key==='GrantItem')}];
 });
})).sort((a,b)=>a.ownerId.localeCompare(b.ownerId)||a.uuid.localeCompare(b.uuid));
// A literal, unconditional GrantItem to a published action can be acquired
// without guessing a choice, actor flag or predicate. The recorded action
// identity is not evidence that its execution is implemented.
const actionRows=rows('actions');
const literalActionGrants=featureRows.flatMap(parent=>(parent.system.rules??[]).flatMap((rule,index)=>{
 if(rule.key!=='GrantItem'||typeof rule.uuid!=='string'||!rule.uuid.startsWith('Compendium.pf2e.actionspf2e.Item.')||
   Object.keys(rule).some(k=>!['key','uuid','allowDuplicate'].includes(k))||rule.allowDuplicate===true)return [];
 const hits=actionRows.filter(x=>rule.uuid==='Compendium.pf2e.actionspf2e.Item.'+x.sourceId||rule.uuid==='Compendium.pf2e.actionspf2e.Item.'+x.name);
 if(hits.length!==1)return [];
 const target=hits[0],actionType=target.system.actionType?.value,count=target.system.actions?.value;
 const cost=actionType==='action'&&[1,2,3].includes(count)?count:['free','reaction','passive'].includes(actionType)?actionType:null;
 if(cost===null||(target.system.rules??[]).some(r=>r.key==='GrantItem'||r.key==='ChoiceSet'))return [];
 return [{parentId:parent.id,ruleIndex:index,uuid:rule.uuid,childId:target.id,childName:target.name,childBook:target.publication.title,
  actions:cost,traits:target.system.traits?.value??[]}];
})).sort((a,b)=>a.parentId.localeCompare(b.parentId)||a.ruleIndex-b.ruleIndex);
const output=JSON.stringify({revision,ancestries,classes,heritages,subclassGrantFlags,literalActionGrants},null,2)+'\n';
const path='src/data/compendium/character-source-facts.json';
if(process.argv.includes('--check')){
 if(read(path)!==output)throw Error('Character source facts are stale; regenerate with node scripts/build-character-source-facts.mjs');
}else writeFileSync(new URL(path,root),output);
console.log('Character source facts: '+ancestries.length+' ancestries, '+classes.length+' classes, '+heritages.length+' heritages.');
