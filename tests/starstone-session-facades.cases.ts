import assert from 'node:assert/strict';
import { createCampaignState } from '../src/data/campaigns/factory';
import { findNextRoadmapSessionInfo } from '../src/lib/roadmapSessionBuilder';
import { INITIAL_SESSION_ONE as pack1 } from '../src/data/campaigns/starstone/sessionOne';
import { INITIAL_SESSION_ONE as legacy1 } from '../src/data/initialCampaign';
import { INITIAL_SESSION_TWO as pack2 } from '../src/data/campaigns/starstone/sessionTwo';
import { INITIAL_SESSION_TWO as legacy2 } from '../src/data/sessionTwo';
import { INITIAL_SESSION_THREE as pack3 } from '../src/data/campaigns/starstone/sessionThree';
import { INITIAL_SESSION_THREE as legacy3 } from '../src/data/sessionThree';
import { INITIAL_SESSION_FOUR as pack4 } from '../src/data/campaigns/starstone/sessionFour';
import { INITIAL_SESSION_FOUR as legacy4 } from '../src/data/sessionFour';
import { INITIAL_SESSION_FIVE as pack5 } from '../src/data/campaigns/starstone/sessionFive';
import { INITIAL_SESSION_FIVE as legacy5 } from '../src/data/sessionFive';
import { INITIAL_SESSION_SIX as pack6 } from '../src/data/campaigns/starstone/sessionSix';
import { INITIAL_SESSION_SIX as legacy6 } from '../src/data/sessionSix';
import { INITIAL_SESSION_SEVEN as pack7 } from '../src/data/campaigns/starstone/sessionSeven';
import { INITIAL_SESSION_SEVEN as legacy7 } from '../src/data/sessionSeven';
import { INITIAL_SESSION_EIGHT as pack8 } from '../src/data/campaigns/starstone/sessionEight';
import { INITIAL_SESSION_EIGHT as legacy8 } from '../src/data/sessionEight';
import { INITIAL_SESSION_NINE as pack9 } from '../src/data/campaigns/starstone/sessionNine';
import { INITIAL_SESSION_NINETEEN as pack19 } from '../src/data/campaigns/starstone/sessionNineteen';
import { INITIAL_SESSION_NINE as legacy9 } from '../src/data/sessionNine';
import { INITIAL_SESSION_TEN as pack10 } from '../src/data/campaigns/starstone/sessionTen';
import { INITIAL_SESSION_TEN as legacy10 } from '../src/data/sessionTen';
import { INITIAL_SESSION_ELEVEN as pack11 } from '../src/data/campaigns/starstone/sessionEleven';
import { INITIAL_SESSION_ELEVEN as legacy11 } from '../src/data/sessionEleven';
import { INITIAL_SESSION_TWELVE as pack12 } from '../src/data/campaigns/starstone/sessionTwelve';
import { INITIAL_SESSION_TWELVE as legacy12 } from '../src/data/sessionTwelve';
import { INITIAL_SESSION_THIRTEEN as pack13 } from '../src/data/campaigns/starstone/sessionThirteen';
import { INITIAL_SESSION_THIRTEEN as legacy13 } from '../src/data/sessionThirteen';
import { INITIAL_SESSION_FOURTEEN as pack14 } from '../src/data/campaigns/starstone/sessionFourteen';
import { INITIAL_SESSION_FOURTEEN as legacy14 } from '../src/data/sessionFourteen';
import { INITIAL_SESSION_FIFTEEN as pack15 } from '../src/data/campaigns/starstone/sessionFifteen';
import { INITIAL_SESSION_FIFTEEN as legacy15 } from '../src/data/sessionFifteen';
import { INITIAL_SESSION_SIXTEEN as pack16 } from '../src/data/campaigns/starstone/sessionSixteen';
import { INITIAL_SESSION_SIXTEEN as legacy16 } from '../src/data/sessionSixteen';
import { INITIAL_SESSION_SEVENTEEN as pack17 } from '../src/data/campaigns/starstone/sessionSeventeen';
import { INITIAL_SESSION_SEVENTEEN as legacy17 } from '../src/data/sessionSeventeen';
import { INITIAL_SESSION_EIGHTEEN as pack18 } from '../src/data/campaigns/starstone/sessionEighteen';
import { INITIAL_SESSION_EIGHTEEN as legacy18 } from '../src/data/sessionEighteen';
import { INITIAL_SESSION_NINETEEN as legacy19 } from '../src/data/sessionNineteen';
import { INITIAL_SESSION_TWENTY as pack20 } from '../src/data/campaigns/starstone/sessionTwenty';
import { INITIAL_SESSION_TWENTY as legacy20 } from '../src/data/sessionTwenty';
import { INITIAL_SESSION_TWENTY_ONE as pack21 } from '../src/data/campaigns/starstone/sessionTwentyOne';
import { INITIAL_SESSION_TWENTY_ONE as legacy21 } from '../src/data/sessionTwentyOne';
import { INITIAL_SESSION_TWENTY_TWO as pack22 } from '../src/data/campaigns/starstone/sessionTwentyTwo';
import { INITIAL_SESSION_TWENTY_TWO as legacy22 } from '../src/data/sessionTwentyTwo';
import { INITIAL_SESSION_TWENTY_THREE as pack23 } from '../src/data/campaigns/starstone/sessionTwentyThree';
import { INITIAL_SESSION_TWENTY_THREE as legacy23 } from '../src/data/sessionTwentyThree';
import { INITIAL_SESSION_TWENTY_FOUR as pack24 } from '../src/data/campaigns/starstone/sessionTwentyFour';
import { INITIAL_SESSION_TWENTY_FOUR as legacy24 } from '../src/data/sessionTwentyFour';
import { INITIAL_SESSION_TWENTY_FIVE as pack25 } from '../src/data/campaigns/starstone/sessionTwentyFive';
import { INITIAL_SESSION_TWENTY_FIVE as legacy25 } from '../src/data/sessionTwentyFive';
import { INITIAL_SESSION_TWENTY_SIX as pack26 } from '../src/data/campaigns/starstone/sessionTwentySix';
import { INITIAL_SESSION_TWENTY_SIX as legacy26 } from '../src/data/sessionTwentySix';

export function checkStarstoneSessionFacades(): void {
  const pairs = [
    [pack1, legacy1],
    [pack2, legacy2],
    [pack3, legacy3],
    [pack4, legacy4],
    [pack5, legacy5],
    [pack6, legacy6],
    [pack7, legacy7],
    [pack8, legacy8],
    [pack9, legacy9],
    [pack10, legacy10],
    [pack11, legacy11],
    [pack12, legacy12],
    [pack13, legacy13],
    [pack14, legacy14],
    [pack15, legacy15],
    [pack16, legacy16],
    [pack17, legacy17],
    [pack18, legacy18],
    [pack19, legacy19],
    [pack20, legacy20],
    [pack21, legacy21],
    [pack22, legacy22],
    [pack23, legacy23],
    [pack24, legacy24],
    [pack25, legacy25],
    [pack26, legacy26],
  ] as const;
  for (const [pack, legacy] of pairs) {
    assert.equal(pack, legacy);
  }
  const campaign = createCampaignState();
  assert.equal(findNextRoadmapSessionInfo(campaign, 26), null);
}
