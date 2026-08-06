const corrections: Record<string, string> = {
  biege: 'beige',
  lavendar: 'lavender',
  mullberry: 'mulberry',
  rustybrown: 'rusty brown',
  skyblue: 'sky blue',
};

export const normalizeCatalogText = (value: string) =>
  value.replace(/\.+$/, '').replace(/[_-]+/g, ' ').replace(/\s+/g, ' ').trim();

export const canonicalCategory = (value: string) => {
  const normalized = normalizeCatalogText(value);
  return normalized.toLowerCase() === 'rayon viscose' ? 'Rayon / Viscose' : titleCase(normalized);
};

export const canonicalFabricName = (value: string) =>
  titleCase(normalizeCatalogText(value).split(' ').map((word) => corrections[word.toLowerCase()] ?? word).join(' '));

const colors = [
  'natural olive green', 'mustard yellow', 'charcoal grey', 'emerald green',
  'bottle green', 'forest green', 'natural beige', 'natural black',
  'natural brown', 'blush pink', 'lemon yellow', 'olive green', 'rusty brown',
  'navy blue', 'royal blue', 'ruby red', 'sky blue', 'lavender', 'burgundy',
  'maroon', 'beige', 'black', 'brown', 'cream', 'grey', 'ivory', 'red', 'white', 'blue',
];

export function canonicalColorFromName(value: string) {
  let normalized = normalizeCatalogText(value).toLowerCase();
  for (const [incorrect, correct] of Object.entries(corrections)) normalized = normalized.replaceAll(incorrect, correct);
  const match = colors.find((color) => normalized.endsWith(color));
  return titleCase(match ?? normalized.split(' ').at(-1) ?? 'Natural');
}

function titleCase(value: string) {
  return value.replace(/\b\w/g, (letter) => letter.toUpperCase());
}
