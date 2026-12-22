// Item definitions. The lantern swap is the headline mechanic; five more
// items come from glowing item crates. Pure logic, no DOM.
export const ITEMS = {
  lantern: { id: 'lantern', name: 'Lantern Swap', icon: 'lantern', color: '#ffc857',
    blurb: 'Drift to light it. Spend it to swap places with the rival ahead.' },
  boost: { id: 'boost', name: 'Ember Boost', icon: 'flame', color: '#ff7a59', blurb: 'A warm burst of speed.' },
  shield: { id: 'shield', name: 'Bubble Shield', icon: 'bubble', color: '#7bf1d3', blurb: 'Blocks one spin-out.' },
  ink: { id: 'ink', name: 'Ink Slick', icon: 'ink', color: '#8e7bff', blurb: 'Drop a slippery ink pool behind you.' },
  rocket: { id: 'rocket', name: 'Firework Rocket', icon: 'rocket', color: '#ff6b9d', blurb: 'Homes to the rival ahead and spins them once.' },
  magnet: { id: 'magnet', name: 'Tide Magnet', icon: 'magnet', color: '#4cc9f0', blurb: 'Pulls you toward the rival ahead and tugs them back.' },
};
export const CRATE_ITEMS = ['boost', 'shield', 'ink', 'rocket', 'magnet'];

// Comeback weighting: racers further back draw stronger items more often.
export function chooseCrateItem(rng, position, fieldSize) {
  const backness = fieldSize > 1 ? (position - 1) / (fieldSize - 1) : 0;
  const weights = {
    boost: 3 + backness * 2, shield: 3, ink: 1 + (1 - backness) * 2.5,
    rocket: 1 + backness * 3.5, magnet: 1.2 + backness * 2.5,
  };
  let total = 0;
  for (const id of CRATE_ITEMS) total += weights[id];
  let roll = rng.next() * total;
  for (const id of CRATE_ITEMS) { roll -= weights[id]; if (roll <= 0) return id; }
  return 'boost';
}
export const LANTERN_FULL = 100;
