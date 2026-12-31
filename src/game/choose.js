/**
 * Offers several things at once, each at its own place with a marker and a prompt, and waits until the player takes one.
 * A choice is { at, name, label, reach }: `at` is a person or a place { x, z, h }, `name` stands at the marker, `label` at the key.
 * `markers` may return other markers than those of the choices.
 */
export async function choose(game, choices, markers = () => choices.map(markerOf)) {
  let taken = null;
  game.choices = choices.map((choice) => ({ ...choice, take: () => (taken = choice) }));
  game.setMarker(markers);
  await game.until(() => taken);
  game.choices = [];
  game.setMarker(null);
  return taken;
}

export const markerOf = ({ at, name }) => (at.pos ? { pos: at.pos, ch: at.ch, label: name } : { ...at, label: name });
