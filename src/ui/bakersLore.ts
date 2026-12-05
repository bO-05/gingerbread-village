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
    eyebrow: 'North Square · Oven No. 1',
    bakeStamp: '180°C · Dark Rye & Honey',
    description:
      'The clock runs three minutes fast so nobody burns the morning lebkuchen. When the copper chimney puffs cardamom smoke, pull up a stool; fresh trays hit the rack in two minutes.',
    ingredients: [
      'Rye dough dark with blackstrap molasses',
      'Hand-piped peppermint dial & pretzel rafters',
      'Poured amber sugar-glass panes'
    ],
    defaultActionLabel: 'Stoke the Ovens'
  },

  windmill: {
    id: 'windmill',
    eyebrow: 'Northwest Knoll',
    bakeStamp: 'Fine Sift · Double Milled',
    description:
      'Four wafer-lattice blades grind rock sugar into the powder that keeps every roof looking freshly snowed on. The miller refuses to sweep the front steps, calling it free icing.',
    ingredients: [
      'Toasted wafer sails on candy-cane spars',
      'Coarse pearl sugar, stone-milled fine',
      'Cinnamon-glazed timber collar'
    ],
    defaultActionLabel: 'Catch the Alpine Gust'
  },

  chapel: {
    id: 'chapel',
    eyebrow: 'East Terrace',
    bakeStamp: 'Hard Crack · 150°C',
    description:
      'Built mostly as an excuse to see how thin melted apricot candy could pour before it snapped. The cast-caramel steeple bell has a surprisingly crisp ping for something you can eat.',
    ingredients: [
      'Pulled apricot & rose barley-sugar glass',
      'Cast-caramel bell in a clove-crumb spire',
      'Scalloped royal-icing rose window'
    ],
    defaultActionLabel: 'Ring the Chapel Bell'
  },

  apothecary: {
    id: 'apothecary',
    eyebrow: 'West Lane',
    bakeStamp: 'Small Batch · Potent',
    description:
      'Half spice cabinet, half winter cure-all. One candied ginger drop clears a frosty nose; two will make you smell like a mulling pot until Tuesday.',
    ingredients: [
      'Crystallized ginger & cracked star anise',
      'Cold-pressed alpine peppermint lozenges',
      'Candied bitter-orange peel jars'
    ],
    defaultActionLabel: 'Brew Spiced Elixir'
  },

  toyshop: {
    id: 'toyshop',
    eyebrow: 'South Market Row',
    bakeStamp: 'Hand-Trimmed · Toffee Gear',
    description:
      'Every wind-up soldier in the bow window runs on butter-toffee gears and a bit of optimism. Keep them away from the hearth or the whole regiment turns into a puddle.',
    ingredients: [
      'Almond marzipan figures, vanilla-brushed',
      'Snap-hardened salted butter toffee cogs',
      'Currants & ruby gumdrop trim'
    ],
    defaultActionLabel: 'Wind the Music Box'
  },

  pond: {
    id: 'pond',
    eyebrow: 'South Crossing',
    bakeStamp: 'Kettle-Poured · Mirror Set',
    description:
      'One wide skillet of clarified mint candy cooled flat in the snow. The waffle-biscuit bridge creaks under heavy boots, though the iced skaters below never seem to mind.',
    ingredients: [
      'Clarified mint hard-candy ice sheet',
      'Crisp butter-wafer arch & pretzel rails',
      'Powdered sugar snowbanks'
    ],
    defaultActionLabel: 'Cue a Figure-Eight Spin'
  }
};
