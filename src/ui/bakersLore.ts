import type { LandmarkId } from '../types/village';

export interface BakersLoreEntry {
  id: LandmarkId;
  eyebrow: string;
  bakeStamp: string;
  description: string;
  ingredients: string[];
  defaultActionLabel: string;
}

export const BAKERS_LORE: Record<LandmarkId, BakersLoreEntry> = {
  bakery: {
    id: 'bakery',
    eyebrow: 'Guildhall · Est. 1847',
    bakeStamp: '350°F · Hearth Fired',
    description:
      'Every loaf of dark spiced honey-bread in the valley rises beneath Zuckerhaus’s spun-sugar clockface. When the gilded hands strike the hour, warm cardamom steam curls from the copper chimney.',
    ingredients: [
      'Blackstrap molasses',
      'Crushed green cardamom',
      'Spun amber sugar panes',
      'Whipped royal icing'
    ],
    defaultActionLabel: 'Stoke the Hearth Oven'
  },

  windmill: {
    id: 'windmill',
    eyebrow: 'North Ridge Mill',
    bakeStamp: 'Stone-Ground · Frost Sifted',
    description:
      'Four wafer-latticed sails catch the alpine updraft, milling crisp sugar crystals into the snowfall that dusts every roof. Local bakers swear a breeze from the north ridge makes the sweetest meringue.',
    ingredients: [
      'Toasted almond flour',
      'Peppermint cane spars',
      'Pearl sugar crystals',
      'Cinnamon bark glaze'
    ],
    defaultActionLabel: 'Catch an Alpine Gust'
  },

  chapel: {
    id: 'chapel',
    eyebrow: 'East Belltower',
    bakeStamp: 'Slow-Baked · Amber Glazed',
    description:
      'Tall lancet windows of melted apricot barley-sugar cast honeyed light across the snowdrifts after dusk. Its cast-caramel steeple bell rings softly whenever a fresh batch cools on the sill.',
    ingredients: [
      'Apricot barley-sugar glass',
      'Ceylon cinnamon quills',
      'Clove-spiced dark crumb',
      'Piped lace filigree'
    ],
    defaultActionLabel: 'Ring the Caramel Bell'
  },

  apothecary: {
    id: 'apothecary',
    eyebrow: 'West Herbary',
    bakeStamp: 'Small-Batch · Cold Steeped',
    description:
      'Behind scalloped shutters hang rows of candied ginger roots, star-anise tinctures, and peppermint lozenges. Travelers stop at the glowing sill for a pocketful of spiced frost drops before crossing the pass.',
    ingredients: [
      'Crystallized ginger root',
      'Whole star anise',
      'Oil of alpine peppermint',
      'Burnt-orange zest'
    ],
    defaultActionLabel: 'Brew Spiced Elixir'
  },

  toyshop: {
    id: 'toyshop',
    eyebrow: 'Workshop Row',
    bakeStamp: 'Hand-Piped · Sugar Lacquered',
    description:
      'Clockwork marzipan soldiers and tin-whistle sleighs crowd the bow window of Master Holzkeks’s workshop. Every cog is carved from hardened toffee and polished with a brushstroke of vanilla bean syrup.',
    ingredients: [
      'Roasted hazelnut marzipan',
      'Salted butter toffee',
      'Madagascar vanilla glaze',
      'Ruby currant gumdrops'
    ],
    defaultActionLabel: 'Wind the Showcase'
  },

  pond: {
    id: 'pond',
    eyebrow: 'South Crossing',
    bakeStamp: 'Poured Sugar · Mirror Set',
    description:
      'Poured from a single kettle of crystal-clear mint hard candy, the pond reflects lanternlight like polished winter glass. A crisp waffle-biscuit footbridge arches across its frosted banks.',
    ingredients: [
      'Clarified mint sugar-glass',
      'Crisp butter wafer planks',
      'Powdered snowdrift rim',
      'Glazed pine-needle sprigs'
    ],
    defaultActionLabel: 'Shimmer the Sugar Pond'
  }
};
