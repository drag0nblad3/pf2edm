const methods={
 Puppeteer:'class-features:vt0idZAV9EDD1UN1',
 Reaper:'class-features:u9U4ySRgjX77gwsq',
} as const;
const fascinations={
 Bone:{id:'class-features:4Y2Bt7bvuOeptAqS',spell:'Bone Spear',spellId:'spells:4JXxqBXigKECcpTm'},
 Blood:{id:'class-features:gyN8OZZ3txxIAKLf',spell:'Blood Infusion',spellId:'spells:tFWa3ouvMC5Zz3P0'},
 Flesh:{id:'class-features:nJLKij2UY2nxVmb9',spell:'Dead Weight',spellId:'spells:4kQMFyRKj5Gv13zl'},
 Spirit:{id:'class-features:qle7hjEReQK0nByC',spell:'Life Tap',spellId:'spells:fgmxDC2PH2TEYGKG'},
} as const;
export const NECROMANCER_SUBCLASSES=Object.keys(methods).flatMap(method=>Object.keys(fascinations).map(fascination=>method+' — '+fascination));
export function necromancerSelection(label:string){
 if(!NECROMANCER_SUBCLASSES.includes(label))return;
 const [method,fascination]=label.split(' — ') as [keyof typeof methods,keyof typeof fascinations];
 return {method,fascination,methodId:methods[method],...fascinations[fascination]};
}
