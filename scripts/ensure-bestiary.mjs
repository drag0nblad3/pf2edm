import {execFileSync} from 'node:child_process';
if(process.env.CI==='true'){
 execFileSync(process.execPath,['--test','tests/bestiary-generator.test.mjs'],{stdio:'inherit'});
 execFileSync(process.execPath,['scripts/build-pf2e-bestiary.mjs','--fetch'],{stdio:'inherit'});
 execFileSync('bun',['tests/bestiary-runtime.test.ts'],{stdio:'inherit'});
}
