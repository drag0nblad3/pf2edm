// Offline, evidence-neutral inventory of the seven bundled compendium snapshots.
// Raw traits are not canonicalized here; registration and automation are separate.
export function inventoryCompendiums(datasets) {
  const configs = [
    ['feats','feat','object','n','l','level','t',5],
    ['spells','spell','object','n','r','rank','t',3],
    ['equipment','item','array','n','l','level','t',4],
    ['creatures','creature','array','name','level','level','traits',4],
    ['staves','staff-reference','object','n','l','level','t',4],
    ['familiar-abilities','familiar-ability','object','n',null,null,'t',null],
    ['tactics','commander-tactic','object','n',null,null,'t',null]
  ];
  const rows = [], seen = new Set();
  const cmp = (a,b) => a < b ? -1 : a > b ? 1 : 0;
  function append({dataset,kind,id,name,level,levelKind,limit,record,traitField,parentKey,flags=[]}) {
    if (typeof id !== 'string' || !id || typeof name !== 'string' || !name) throw Error('Invalid source identity: '+dataset);
    const key = JSON.stringify([dataset,kind,id]);
    if (seen.has(key)) throw Error('Duplicate source: '+key);
    seen.add(key);
    const value = record[traitField];
    let traitState = 'absent', rawTraits = [];
    if (Object.prototype.hasOwnProperty.call(record,traitField)) {
      if (Array.isArray(value) && value.every(t => typeof t==='string' && t.trim().length>0)) {
        traitState = value.length ? 'present' : 'empty';
        rawTraits = [...new Set(value)].sort(cmp);
        if (rawTraits.length !== value.length) flags.push('duplicate-raw-trait');
      } else traitState = 'invalid';
    }
    if (level !== undefined && (!Number.isInteger(level) || (levelKind==='rank' && level<0))) {
      flags.push('invalid-level'); level=undefined;
    }
    const priority = limit===null || level===undefined ? 'unknown' : level<=limit ? 'low' : 'higher';
    rows.push({key,dataset,kind,id,name,level,levelKind,priority,parentKey,traitState,rawTraits,flags:[...new Set(flags)].sort(cmp)});
    return key;
  }
  const datasetCounts={};
  for(const [dataset,kind,shape,nameField,levelField,levelKind,traitField,limit] of configs){
    const data=datasets[dataset];
    if (!data || typeof data!=='object' || Array.isArray(data)!==(shape==='array')) throw Error('Missing or invalid dataset: '+dataset);
    const entries=shape==='array'?data.map(record=>[record?.id,record]):Object.entries(data);
    datasetCounts[dataset]=entries.length;
    for(const [id,record] of entries){
      if (!record || typeof record!=='object' || Array.isArray(record)) throw Error('Invalid record: '+dataset+'/'+id);
      const flags=[];
      if (levelField && !Object.prototype.hasOwnProperty.call(record,levelField)) flags.push('missing-level');
      if (dataset==='equipment' && record.manual===true) flags.push('importer-manual-review');
      if (dataset==='creatures' && Array.isArray(record.notes) && record.notes.length) flags.push('importer-review-notes');
      if (dataset==='spells' && record.atk===1 && Array.isArray(record.t) && !record.t.includes('attack')) flags.push('attack-marker-without-attack-trait');
      if (dataset==='tactics') flags.push('known-import-trait-filter');
      const level=levelField?record[levelField]:undefined;
      const parentKey=append({dataset,kind,id,name:record[nameField],level,levelKind,limit,record,traitField,flags});
      if(dataset!=='creatures') continue;
      for(const [field,childKind] of [['strikes','creature-strike'],['abilities','creature-ability']]){
        if(!Array.isArray(record[field])) throw Error('Invalid creature '+field+': '+id);
        const occurrences=new Map();
        for(const child of record[field]){
          if (!child || typeof child.name!=='string' || !child.name) throw Error('Invalid creature child: '+id);
          const label=typeof child.slug==='string'&&child.slug?child.slug:child.name;
          const ordinal=occurrences.get(label)??0;occurrences.set(label,ordinal+1);
          const childFlags=[];
          if (field==='strikes' && Array.isArray(child.attackEffects) && child.attackEffects.length) childFlags.push('attack-effects-review');
          if (field==='abilities' && child.action==='passive') childFlags.push('passive-ability-review');
          append({dataset,kind:childKind,id:JSON.stringify([id,label,ordinal]),name:child.name,level,levelKind,limit,record:child,traitField:'traits',parentKey,flags:childFlags});
        }
      }
    }
  }
  rows.sort((a,b)=>cmp(a.key,b.key));
  const groups=new Map(), traitCounts=new Map();
  for(const row of rows){
    if(!groups.has(row.kind))groups.set(row.kind,{kind:row.kind,count:0,low:0,higher:0,unknown:0,traitsPresent:0,traitsEmpty:0,traitsAbsent:0,traitsInvalid:0,flagged:0});
    const group=groups.get(row.kind);
    group.count++;group[row.priority]++;
    group[{present:'traitsPresent',empty:'traitsEmpty',absent:'traitsAbsent',invalid:'traitsInvalid'}[row.traitState]]++;
    if(row.flags.length) group.flagged++;
    for(const trait of row.rawTraits){
      const key=JSON.stringify([row.kind,trait]);
      if(!traitCounts.has(key))traitCounts.set(key,{kind:row.kind,trait,count:0,low:0,higher:0,unknown:0});
      const count=traitCounts.get(key);count.count++;count[row.priority]++;
    }
  }
  return {datasetCounts,topLevelCount:Object.values(datasetCounts).reduce((a,b)=>a+b,0),nestedCount:rows.filter(r=>r.parentKey!==undefined).length,
    groups:[...groups.values()].sort((a,b)=>cmp(a.kind,b.kind)),
    traits:[...traitCounts.values()].sort((a,b)=>cmp(a.kind,b.kind)||b.count-a.count||cmp(a.trait,b.trait)),rows};
}
