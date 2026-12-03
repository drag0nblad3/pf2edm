// Branch-local opt-in. No save mutation, persistent setting or server dependency.
// Explicit test/caller mode overrides the URL; unknown modes stay native.
export type FoundryRiderMode='native'|'translated';
export function foundryRiderMode(explicit?:FoundryRiderMode,search?:string):FoundryRiderMode{
 if(explicit!==undefined)return explicit==='translated'?'translated':'native';
 const query=search??(typeof window!=='undefined'?window.location.search:'');
 return new URLSearchParams(query).get('foundryRules')==='1'?'translated':'native';
}
