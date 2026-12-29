import type { ConversationScene } from '../../../types/pf2e';
import { SUNBOUGH_BOOK2_MAPS } from './maps';

/** Session 5, Commission 4: every hero tells the house a tale of their own. */
export const SUNBOUGH_TALL_TALES: ConversationScene = {
  id: 's5-tall-tails-contest',
  type: 'conversation',
  title: 'Tell a Tale · The Tall Tails Contest',
  location: 'Nantambu Harbor Canal · Tall Tails Riverside House',
  backdropUrl: SUNBOUGH_BOOK2_MAPS.canalCityOverview.url,
  restAvailability: 'short_only',
  introNarration:
    'Paper lanterns glow amber over the crowded balconies of **Tall Tails Riverside House**, where Nantambu eats, argues and tells lies about its uncles. Tonight is for the Golden Crane Cup.\n\nHigh Chronicler Sefu has entered every one of you. He mentions this now, over dessert, and looks delighted with himself. "One tale each! It must have a person in it, and an animal, and the animal must be *strange*. Stop while they still want more. That is the whole art, and nobody ever listens."\n\nFour regulars have already had their turn, and the house is still warm from it. The stage is yours.',
  contest: {
    pointName: 'Story Point',
    houseName: 'The House',
    dc: 20,
    aspectLimit: 2,
    animals: [
      { id: 'griffon', name: 'griffon' },
      { id: 'beetle', name: 'giant beetle' },
      { id: 'tiger', name: 'tiger' },
      { id: 'cobra', name: 'cobra' },
      { id: 'crab', name: 'canal crab' },
      { id: 'hen', name: 'speckled hen' },
      { id: 'parrot', name: 'parrot' },
    ],
    gifts: [
      { id: 'foresight', clause: 'knows what you are about to say' },
      { id: 'lies', clause: 'grows an inch with every lie it hears' },
      { id: 'sounds', clause: 'swallows a sound and gives it back years later' },
      { id: 'tracks', clause: 'is never where its tracks are' },
      { id: 'rivers', clause: 'remembers every river it has crossed' },
      { id: 'debts', clause: 'can be seen only by people who owe money' },
    ],
    aspects: [
      {
        id: 'animal',
        label: 'Describe the animal',
        hint: 'Put the creature in the room.',
        skills: ['nature'],
        lines: {
          criticalSuccess: [
            'You do the walk. Just the walk, three steps across the boards, and a child at the front climbs into her father’s lap to get away from the {animal}.',
            'You leave a silence exactly the size of a {animal}. Half the house turns round to look at it.',
          ],
          success: [
            'You give them the smell of it first, then the eyes. By the time the {animal} moves, everyone knows where it is standing.',
            'A ferryman nods along. He has met a {animal}, and you have it right.',
            'You tell them what a {animal} does when it thinks nobody is watching. They lean in to be nobody.',
          ],
          failure: [
            'You describe the {animal} with great care, and it stays a description.',
            'Someone calls out that this is a very ordinary {animal}. It is, a bit.',
          ],
          criticalFailure: [
            'You give the {animal} the wrong number of legs. The house counts them aloud for you.',
            'A cook leans out of the kitchen to say that no {animal} on this earth has ever done that. She is right, and she stays to watch.',
          ],
        },
      },
      {
        id: 'gift',
        label: 'Reveal what is strange about it',
        hint: 'Make the impossible part sound like the true part.',
        skills: ['arcana', 'deception', 'occultism'],
        lines: {
          criticalSuccess: [
            '"This one," you say, "{gift}." You say it like the price of rice. Nobody laughs, and then everybody looks at the door.',
            'You never say it outright. You let a man at table six work it out, that this {animal} {gift}, and he says it aloud for you in a very small voice.',
          ],
          success: [
            'You tell them the {animal} {gift}, and someone says "of course it does", as though they had always suspected.',
            'You explain how you found out that it {gift}. It cost you a hat. They believe the hat, so they believe the rest.',
            'You show them how a {animal} that {gift} would get its breakfast. It is horribly sensible.',
          ],
          failure: [
            'The {animal} {gift}. You hear yourself explain it twice, which is once too many.',
            'They would like to believe it. You can see them trying.',
          ],
          criticalFailure: [
            'You forget which strange thing you gave the {animal} and hand it another one. A small boy asks which it is. There is no good answer.',
            '"So why didn’t it just...?" says a voice from the balcony, and your tale has a hole in it you could row through.',
          ],
        },
      },
      {
        id: 'lore',
        label: 'Recall an older tale',
        hint: 'Stand it on a story their grandmothers told.',
        skills: ['society'],
        lines: {
          criticalSuccess: [
            'You use the old opening, the one with the four hunters, and forty voices give you the second line before you can. Grandmother Oka puts down her cup.',
            'You name the village. A woman by the rail stands up, because it is hers, and her aunt used to tell it this way.',
          ],
          success: [
            'You borrow a line everyone’s grandmother used and give it a new place to live. Heads nod around the room.',
            'You mention in passing that the four hunters met a {animal} too. The older tables murmur. They had wondered about that.',
            'You tell them who told you, and who told *them*. The tale puts on weight.',
          ],
          failure: [
            'You know this part very well, and it shows. It sounds like a lesson.',
            'The old tale is a good one. They have heard it, though, and told better.',
          ],
          criticalFailure: [
            'That is not how the old tale ends, and nine people tell you so at once, with nine different endings.',
            'You credit the tale to the wrong ward. The right ward is sitting on your left.',
          ],
        },
      },
      {
        id: 'drama',
        label: 'Raise the stakes',
        hint: 'Something has to go wrong now.',
        skills: ['deception', 'performance'],
        easier: { requiresFlag: 's3_maren_surrendered', dc: 18, note: 'You know how a story about mercy goes. You were in one.' },
        lines: {
          criticalSuccess: [
            'You stop with one hand on a door that isn’t there. You wait. Somebody at the back says "*don’t*", quite loudly, and means it.',
            'You drop your voice until they have to hold their breath to hear it. When the {animal} finally turns its head, a plate breaks.',
          ],
          success: [
            'The bridge goes, the lamp goes, and the {animal} is on this side of the water. Nobody is eating now.',
            'You make them like the fool in your tale, and then you put the fool in terrible trouble.',
            'Just when it is over, it isn’t. You hear forty people sit back down.',
          ],
          failure: [
            'You raise your voice where you should have lowered it. The danger goes by like a cart.',
            'It is very exciting. You can tell, because you keep saying so.',
          ],
          criticalFailure: [
            'You kill off the hero by accident and have to bring them back with a cough. Captain Bramble weeps with laughter.',
            'You give away the ending. You see it leave your mouth and cannot catch it.',
          ],
        },
      },
      {
        id: 'crowd',
        label: 'Bring the room in',
        hint: 'Make it their tale as well.',
        skills: ['performance'],
        easier: { requiresFlag: 's5_halima_story_tip', dc: 18, note: 'Halima told you what this house likes.' },
        lines: {
          criticalSuccess: [
            'You give them the lock-keeper’s call, and they give it back so hard the lanterns swing. The cooks come out banging spoons.',
            'You ask the smallest child in the house what the {animal} did next. She tells you. It is better than what you had, and you use it.',
          ],
          success: [
            'You clap a slow beat and take your hands away, and the beat keeps going without you.',
            'You put a real person from table four into the tale, and make her braver than she is. She will dine out on it for a year.',
            'Every time you say "{animal}", the balcony stamps. You start saying it more.',
          ],
          failure: [
            'A few kind tables join in. You can hear exactly how few.',
            'You ask them a question. They seem to think you know the answer.',
          ],
          criticalFailure: [
            'You start a song in a key that belongs to nobody. Even the canal goes quiet.',
            'You ask for a volunteer and get the one man everybody else in the house was hoping you wouldn’t.',
          ],
        },
      },
    ],
    rivals: [
      { name: 'Grandmother Oka', points: 7, tieDc: 22, tale: 'a river that adopted a boy, told so softly the cooks stopped chopping' },
      { name: 'Captain Bramble', points: 5, tieDc: 20, tale: 'a forty-foot crab, one soup ladle, and a great deal of shouting' },
      { name: 'Silvertongue Nemi', points: 4, tieDc: 18, tale: 'a goose who was elected to the harbor council and did rather well' },
      { name: 'Chronicler Daro', points: 2, tieDc: 14, tale: 'eleven perfect verses about a conqueror, and then the twelfth' },
    ],
    tieSkill: 'performance',
    finishedFlag: 's5_tall_tails_complete',
    winFlag: 's5_tall_tails_won',
    winText:
      'High Chronicler Sefu counts the tokens twice and lifts the **Golden Crane Story-Cup** toward {winner}. Grandmother Oka is the first on her feet, and by morning half the canal will be telling that tale as its own. (Commission 4 Complete!)',
    loseText:
      'The Golden Crane Cup goes to **Grandmother Oka**, who has earned it before and will again. She makes the whole house drink to your tales, and asks, quite seriously, whether she might borrow one. (Commission 4 Complete!)',
  },
  startTurnId: 'last-bow',
  returnNodeId: 's5-kafira-hub',
  nextNodeId: 's5-kafira-hub',
  turns: {
    'last-bow': {
      id: 'last-bow',
      speakerName: 'High Chronicler Sefu',
      speakerRole: 'Judge · Tall Tails Riverside House',
      text: '"In your own time. And when you have all finished, somebody must take the bow. It is only polite."',
      options: [
        {
          id: 'opt-tale-bow-heroic',
          label: 'Take the bow for your classmates, and everyone who stood on Welcome Walk.',
          concludesConversation: true,
          choice: {
            id: 's5_tall_tails_standing',
            value: 'heroic_verse',
            summary: 'Took the last bow at Tall Tails in your classmates’ names.',
            traits: ['eloquent', 'inspiring'],
          },
          outcomes: { success: 'You say their names, all of them. Someone starts to clap at the third, and nobody stops until the last.' },
        },
        {
          id: 'opt-tale-bow-neighbors',
          label: 'Point at the tables and make Nantambu’s working people take the bow instead.',
          concludesConversation: true,
          choice: {
            id: 's5_tall_tails_standing',
            value: 'peoples_voice',
            summary: 'Gave the last bow at Tall Tails to Nantambu’s working people.',
            traits: ['civic', 'humble'],
          },
          outcomes: { success: 'A ferryman at the back stands up, bows, and wipes his eyes. He says it was the pepper.' },
        },
        {
          id: 'opt-tale-bow-hush',
          label: 'Ask the house for one quiet breath, to hear the canal under the floor.',
          concludesConversation: true,
          choice: {
            id: 's5_tall_tails_standing',
            value: 'monsoon_poet',
            summary: 'Ended the night at Tall Tails with a quiet breath for the river.',
            traits: ['poetic', 'serene'],
          },
          outcomes: { success: 'For three breaths there is only water moving in the dark. Then the cheering starts.' },
        },
        {
          id: 'opt-tale-bow-lights',
          label: 'Send up a handful of lights, and bow under them like a showoff.',
          concludesConversation: true,
          choice: {
            id: 's5_tall_tails_standing',
            value: 'starlit_chronicler',
            summary: 'Bowed under a handful of floating lights at Tall Tails.',
            traits: ['wondrous', 'arcane'],
          },
          outcomes: { success: 'The lights drift out over the tables, and children lean from the balconies to catch them.' },
        },
      ],
    },
  },
};
