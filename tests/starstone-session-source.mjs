import { readFileSync } from 'node:fs';
const files = {
  "sessionOne": [
    "sessionOneEncounterPart01.ts",
    "sessionOneEncounterPart02.ts",
    "sessionOneEncounterPart03.ts",
    "sessionOneEncounterPart04.ts",
    "sessionOne.ts",
    "sessionOneNodes01.ts",
    "sessionOneNodes02.ts",
    "sessionOneNodes03.ts",
    "sessionOneNodes04.ts",
    "sessionOneNodes04Continuation.ts",
    "sessionOneNodes05.ts",
    "sessionOneNodes06.ts",
    "sessionOneNodes07.ts",
    "sessionOneNodes08.ts"
  ],
  "sessionTwo": [
    "sessionTwoEncounterPart01.ts",
    "sessionTwoEncounterPart02.ts",
    "sessionTwo.ts",
    "sessionTwoNodes01.ts",
    "sessionTwoNodes02.ts",
    "sessionTwoNodes03.ts",
    "sessionTwoNodes04.ts",
    "sessionTwoNodes04Continuation.ts",
    "sessionTwoNodes05.ts"
  ],
  "sessionThree": [
    "sessionThreeEncounterPart01.ts",
    "sessionThreeEncounterPart02.ts",
    "sessionThreeEncounterPart03.ts",
    "sessionThree.ts",
    "sessionThreeNodes01.ts",
    "sessionThreeNodes02.ts",
    "sessionThreeNodes02Continuation.ts",
    "sessionThreeNodes03.ts",
    "sessionThreeNodes03Continuation.ts"
  ],
  "sessionFour": [
    "sessionFourEncounterPart01.ts",
    "sessionFourEncounterPart02.ts",
    "sessionFourEncounterPart03.ts",
    "sessionFour.ts",
    "sessionFourNodes01.ts",
    "sessionFourNodes01Continuation.ts",
    "sessionFourNodes02.ts",
    "sessionFourNodes02Continuation.ts",
    "sessionFourNodes03.ts"
  ],
  "sessionFive": [
    "sessionFiveEncounterPart01.ts",
    "sessionFiveEncounterPart02.ts",
    "sessionFive.ts",
    "sessionFiveNodes01.ts",
    "sessionFiveNodes02.ts",
    "sessionFiveNodes03.ts",
    "sessionFiveNodes03Continuation.ts",
    "sessionFiveNodes04.ts"
  ],
  "sessionSix": [
    "sessionSixEncounters.ts",
    "sessionSix.ts",
    "sessionSixNodes01.ts",
    "sessionSixNodes01Continuation.ts",
    "sessionSixNodes02.ts"
  ],
  "sessionSeven": [
    "sessionSevenEncountersTerrain.ts",
    "sessionSevenEncounters.ts",
    "sessionSeven.ts",
    "sessionSevenNodes01.ts",
    "sessionSevenNodes01Continuation.ts",
    "sessionSevenNodes02.ts"
  ],
  "sessionEight": [
    "sessionEightEncountersTerrain.ts",
    "sessionEightEncounters.ts",
    "sessionEightEncountersFinale.ts",
    "sessionEight.ts",
    "sessionEightNodes01.ts",
    "sessionEightNodes01Continuation.ts",
    "sessionEightNodes02.ts"
  ],
  "sessionNine": [
    "sessionNineEncountersTerrain.ts",
    "sessionNineEncounters.ts",
    "sessionNineEncountersFinale.ts",
    "sessionNine.ts",
    "sessionNineNodes01.ts",
    "sessionNineNodes02.ts",
    "sessionNineNodes02Continuation.ts"
  ],
  "sessionTen": [
    "sessionTenEncounters.ts",
    "sessionTen.ts",
    "sessionTenNodes01.ts",
    "sessionTenNodes02.ts"
  ],
  "sessionEleven": [
    "sessionElevenEncounters.ts",
    "sessionEleven.ts",
    "sessionElevenNodes01.ts",
    "sessionElevenNodes02.ts"
  ],
  "sessionTwelve": [
    "sessionTwelveEncounters.ts",
    "sessionTwelve.ts",
    "sessionTwelveNodes01.ts",
    "sessionTwelveNodes02.ts"
  ],
  "sessionThirteen": [
    "sessionThirteenEncounters.ts",
    "sessionThirteen.ts",
    "sessionThirteenNodes01.ts",
    "sessionThirteenNodes02.ts"
  ],
  "sessionFourteen": [
    "sessionFourteenEncounters.ts",
    "sessionFourteen.ts",
    "sessionFourteenNodes01.ts",
    "sessionFourteenNodes02.ts"
  ],
  "sessionFifteen": [
    "sessionFifteenEncounters.ts",
    "sessionFifteen.ts",
    "sessionFifteenNodes01.ts",
    "sessionFifteenNodes02.ts"
  ],
  "sessionSixteen": [
    "sessionSixteenEncounters.ts",
    "sessionSixteen.ts",
    "sessionSixteenNodes01.ts",
    "sessionSixteenNodes02.ts"
  ],
  "sessionSeventeen": [
    "sessionSeventeenEncountersTerrain.ts",
    "sessionSeventeenEncounters.ts",
    "sessionSeventeen.ts",
    "sessionSeventeenNodes01.ts",
    "sessionSeventeenNodes02.ts"
  ],
  "sessionEighteen": [
    "sessionEighteenEncountersTerrain.ts",
    "sessionEighteenEncounters.ts",
    "sessionEighteen.ts",
    "sessionEighteenNodes01.ts",
    "sessionEighteenNodes02.ts"
  ],
  "sessionNineteen": [
    "sessionNineteenEncountersTerrain.ts",
    "sessionNineteenEncounters.ts",
    "sessionNineteen.ts",
    "sessionNineteenNodes01.ts",
    "sessionNineteenNodes02.ts"
  ],
  "sessionTwenty": [
    "sessionTwentyEncountersTerrain.ts",
    "sessionTwentyEncounters.ts",
    "sessionTwenty.ts",
    "sessionTwentyNodes01.ts",
    "sessionTwentyNodes02.ts"
  ],
  "sessionTwentyOne": [
    "sessionTwentyOneEncountersTerrain.ts",
    "sessionTwentyOneEncounters.ts",
    "sessionTwentyOne.ts",
    "sessionTwentyOneNodes01.ts",
    "sessionTwentyOneNodes02.ts"
  ],
  "sessionTwentyTwo": [
    "sessionTwentyTwoEncountersTerrain.ts",
    "sessionTwentyTwoEncounters.ts",
    "sessionTwentyTwo.ts",
    "sessionTwentyTwoNodes01.ts",
    "sessionTwentyTwoNodes02.ts"
  ],
  "sessionTwentyThree": [
    "sessionTwentyThreeEncountersTerrain.ts",
    "sessionTwentyThreeEncounters.ts",
    "sessionTwentyThree.ts",
    "sessionTwentyThreeNodes01.ts",
    "sessionTwentyThreeNodes02.ts"
  ],
  "sessionTwentyFour": [
    "sessionTwentyFourEncountersTerrain.ts",
    "sessionTwentyFourEncounters.ts",
    "sessionTwentyFour.ts",
    "sessionTwentyFourNodes01.ts",
    "sessionTwentyFourNodes02.ts"
  ],
  "sessionTwentyFive": [
    "sessionTwentyFiveEncountersTerrain.ts",
    "sessionTwentyFiveEncounters.ts",
    "sessionTwentyFive.ts",
    "sessionTwentyFiveNodes01.ts",
    "sessionTwentyFiveNodes02.ts"
  ],
  "sessionTwentySix": [
    "sessionTwentySixEncountersTerrain.ts",
    "sessionTwentySixEncounters.ts",
    "sessionTwentySix.ts",
    "sessionTwentySixNodes01.ts",
    "sessionTwentySixNodes02.ts"
  ]
};
export function readSessionSource(name) {
  const key = name === 'initialCampaign' ? 'sessionOne' : name;
  const paths = files[key];
  if (!paths) throw new Error('Unknown Starstone session '+name);
  return paths.map(file => readFileSync(new URL('../src/data/campaigns/starstone/'+file,import.meta.url),'utf8')).join('\n');
}

/** Source checks for a logical module include its adjacent scene/terrain shards. */
export function readSessionModuleSource(file) {
  const paths = Object.values(files).find(group => group.includes(file));
  if (!paths) throw new Error('Unknown Starstone source module '+file);
  const stem = file.slice(0,-3);
  return paths.filter(p => p === file || p.startsWith(stem+'Continuation.') || p.startsWith(stem+'Terrain.') || p.startsWith(stem+'Finale.'))
    .map(p => readFileSync(new URL('../src/data/campaigns/starstone/'+p,import.meta.url),'utf8')).join('\n');
}
