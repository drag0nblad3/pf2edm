// Exact published identity of authored display labels (equipment and special
// labels). Identity and provenance only: a linked label grants no rules.
const LICENSES=['ORC','OGL'];
const SPECIAL_PACKS=['class-features','actions','ancestry-features'];
const escape=value=>value.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');

export function createLabelIdentity(archiveSources,nameKey,arr){
  const byId=new Map(archiveSources.filter(r=>r.pack==='equipment'||SPECIAL_PACKS.includes(r.pack)).map(r=>[r.id,r]));
  const hasEquipment=archiveSources.some(r=>r.pack==='equipment');
  const strip=name=>name.replace(/\s*\(×\d+\)\s*$/,'');
  /** Equipment labels must name the pinned standalone record exactly. */
  const equipment=(pc,label)=>{
    const id=pc.equipmentSourceIds?.[label];
    if(id===undefined)return undefined;
    if(!arr(pc.equipment).some(name=>strip(name)===label))throw Error('Equipment source for absent label '+pc.id+': '+label);
    const r=byId.get(id);
    if(hasEquipment&&(r?.pack!=='equipment'||nameKey(r.name)!==nameKey(label)||!LICENSES.includes(r.publication?.license)))throw Error('Equipment source mismatch '+pc.id+': '+label+' → '+id);
    return id;
  };
  /** Decorated special labels ("Sneak Attack (1d6)") must contain the exact
   * name of a licensed standalone class feature, action or ancestry feature
   * as whole words. Returns the archive name used for evidence lookup. */
  const special=(pc,label)=>{
    const id=pc.specialSourceIds?.[label];
    if(id===undefined)return undefined;
    if(!arr(pc.specials).includes(label))throw Error('Special source for absent label '+pc.id+': '+label);
    const r=byId.get(id);
    if(!archiveSources.length)return {id,name:label};
    const words=r&&new RegExp('(^|[^a-z0-9])'+escape(nameKey(r.name))+'($|[^a-z0-9])').test(nameKey(label));
    if(!r||r.parentId!==null||!SPECIAL_PACKS.includes(r.pack)||!LICENSES.includes(r.publication?.license)||!words)throw Error('Special source mismatch '+pc.id+': '+label+' → '+id);
    return {id,name:r.name};
  };
  const validate=pc=>{
    for(const label of Object.keys(pc.equipmentSourceIds??{}))equipment(pc,label);
    for(const label of Object.keys(pc.specialSourceIds??{}))special(pc,label);
  };
  return {equipment,special,validate};
}
