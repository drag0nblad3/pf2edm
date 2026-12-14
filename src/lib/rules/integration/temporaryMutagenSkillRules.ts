export type TemporaryMutagenSkillRule={phase:'creation'|'activation';mode:'at-least-trained'|'untrained';value:number;seconds:number;intOnly?:true};
export const temporaryMutagenSkillRules:Readonly<Record<string,TemporaryMutagenSkillRule>>={
 'equipment:ZGojRKG1yYiVWemR':{phase:'creation',mode:'at-least-trained',value:3,seconds:3600,intOnly:true},
 'equipment:VBK9i74dry8yf8f0':{phase:'creation',mode:'at-least-trained',value:4,seconds:3600},
 'equipment:YwRAHWW8yUI07sy9':{phase:'activation',mode:'untrained',value:1,seconds:60},
 'equipment:lIExlUFBKvBue8hb':{phase:'activation',mode:'untrained',value:2,seconds:600},
 'equipment:uggpIk6vguWFXVli':{phase:'activation',mode:'untrained',value:3,seconds:3600},
 'equipment:uD5vRYVOXNJ53sEE':{phase:'activation',mode:'untrained',value:4,seconds:3600},
};
