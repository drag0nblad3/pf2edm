import {NPC_GENERATED_PORTRAITS} from '../../data/tokenAssetCatalog';
import mara from '../../data/liveCampaigns/the-broken-marches/portraits/mara-venn.webp';
import voss from '../../data/liveCampaigns/the-broken-marches/portraits/edric-voss.webp';
import hilda from '../../data/liveCampaigns/the-broken-marches/portraits/hilda-copperhand.webp';
import lethiel from '../../data/liveCampaigns/the-broken-marches/portraits/lethiel-rowanstep.webp';
import osric from '../../data/liveCampaigns/the-broken-marches/portraits/brother-osric.webp';
import pella from '../../data/liveCampaigns/the-broken-marches/portraits/pella-reed.webp';
import kargan from '../../data/liveCampaigns/the-broken-marches/portraits/kargan-stonejaw.webp';
import tink from '../../data/liveCampaigns/the-broken-marches/portraits/tink-brassbutton.webp';
import vale from '../../data/liveCampaigns/the-broken-marches/portraits/sergeant-vale.webp';
import ruska from '../../data/liveCampaigns/the-broken-marches/portraits/ruska-alder.webp';
import ysold from '../../data/liveCampaigns/the-broken-marches/portraits/ysold-mere.webp';
import rowan from '../../data/liveCampaigns/the-broken-marches/portraits/rowan-ash.webp';
import brann from '../../data/liveCampaigns/the-broken-marches/portraits/brann-pike.webp';

/** Portraits available to campaign authors; campaign-specific images stay behind the live-DM build flag. */
export const LIVE_CAMPAIGN_PORTRAITS = {
  ...NPC_GENERATED_PORTRAITS,
  'broken-marches-mara-venn': mara,
  'broken-marches-edric-voss': voss,
  'broken-marches-hilda-copperhand': hilda,
  'broken-marches-lethiel-rowanstep': lethiel,
  'broken-marches-brother-osric': osric,
  'broken-marches-pella-reed': pella,
  'broken-marches-kargan-stonejaw': kargan,
  'broken-marches-tink-brassbutton': tink,
  'broken-marches-sergeant-vale': vale,
  'broken-marches-ruska-alder': ruska,
  'broken-marches-ysold-mere': ysold,
  'broken-marches-rowan-ash': rowan,
  'broken-marches-brann-pike': brann,
};
