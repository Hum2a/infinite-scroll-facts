import type { Fact } from './types';

interface Seed {
  text: string;
  language: string;
}

const SEEDS: Seed[] = [
  { language: 'en', text: 'Honey never spoils; edible honey has been found in ancient Egyptian tombs.' },
  { language: 'en', text: 'A group of flamingos is called a flamboyance.' },
  { language: 'en', text: 'Octopuses have three hearts and blue blood.' },
  { language: 'en', text: 'Bananas are berries, and strawberries are not.' },
  { language: 'en', text: 'The Eiffel Tower grows a few centimetres taller in summer as the iron expands.' },
  { language: 'en', text: 'Wombat droppings are cube-shaped.' },
  { language: 'en', text: 'A day on Venus is longer than a year on Venus.' },
  { language: 'en', text: 'Sharks have been around longer than trees.' },
  { language: 'en', text: 'The inventor of the Pringles can is buried in one.' },
  { language: 'en', text: 'Cows have best friends and get stressed when they are separated.' },
  { language: 'en', text: 'There are more possible iterations of a game of chess than atoms in the observable universe.' },
  { language: 'en', text: 'Oxford University is older than the Aztec Empire.' },
  { language: 'de', text: 'Honig verdirbt nicht; in ägyptischen Gräbern fand man noch essbaren Honig.' },
  { language: 'de', text: 'Oktopusse haben drei Herzen und blaues Blut.' },
  { language: 'de', text: 'Bananen sind botanisch Beeren, Erdbeeren nicht.' },
  { language: 'de', text: 'Ein Tag auf der Venus dauert länger als ein Venusjahr.' },
];

function slug(text: string): string {
  let hash = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return (hash >>> 0).toString(16).padStart(8, '0');
}

export function offlineFacts(language: string): Fact[] {
  const requested = language.trim().toLowerCase() || 'en';
  const matches = SEEDS.filter((seed) => seed.language === requested);
  const pool = matches.length > 0 ? matches : SEEDS.filter((seed) => seed.language === 'en');
  return pool.map((seed) => ({
    id: `offline-${seed.language}-${slug(seed.text)}`,
    text: seed.text,
    language: seed.language,
    source: 'offline',
    offline: true,
  }));
}

export function pickRandomOffline(language: string): Fact {
  const pool = offlineFacts(language);
  const index = Math.floor(Math.random() * pool.length);
  return pool[index] ?? pool[0]!;
}

export function pickDailyOffline(language: string, date: Date): Fact {
  const pool = offlineFacts(language);
  const key = date.toISOString().slice(0, 10);
  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (Math.imul(hash, 31) + key.charCodeAt(i)) >>> 0;
  }
  return pool[hash % pool.length]!;
}
