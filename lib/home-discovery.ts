import { status, type Wine } from './domain';
import { vintageStatus } from './evidence';
import type { tasteProfile } from './taste';

// These are regional stories, never tasting notes or provenance for a particular bottle.
export const regions = [
  {
    id: 'mendoza', name: 'Mendoza', place: 'Argentina', country: 'argentina',
    matches: /\b(mendoza|valle de uco|uco valley)\b/, focus: '64% 9%',
    story: 'Snow high in the Andes melts into the water that feeds Mendoza’s vineyards.',
    note: 'In Mendoza, altitude changes the growing conditions from one vineyard to the next. Look for the Uco Valley on a Malbec label.',
    taste: 'Does the fruit remind you of fresh plums or something darker, like blackberry jam?',
    source: 'Wines of Argentina', url: 'https://winesofargentina.org/en/provinces/mendoza',
  },
  {
    id: 'sonoma', name: 'Sonoma', place: 'California, USA', country: 'usa',
    matches: /\b(sonoma|russian river valley)\b/, focus: '69% 40%',
    story: 'In the Russian River Valley, the evening fog rolls in from the Pacific.',
    note: 'That cool air lingers into the morning. Some vineyards on the Sonoma Coast sit high enough to catch the sun above the fog.',
    taste: 'With a Sonoma Pinot Noir, try picking out a single fruit before you swirl. What changes after?',
    source: 'Sonoma County Vintners', url: 'https://sonomawine.com/appellations/',
  },
  {
    id: 'sicily', name: 'Sicily', place: 'Italy', country: 'italy',
    matches: /\b(sicily|sicilia|etna)\b/, focus: '69% 12%',
    story: 'On Mount Etna, vines climb volcanic slopes over 3,000 feet above the sea.',
    note: 'The same volcano is home to both red and white wines. Look for Nerello Mascalese in Etna Rosso and Carricante in Etna Bianco.',
    taste: 'Take a sip and pause. Is it the fruit, the acidity or the texture that lingers?',
    source: 'Italia.it', url: 'https://www.italia.it/en/sicily/things-to-do/wine-tour-north-east-sicily-things-do-see',
  },
  {
    id: 'finger-lakes', name: 'Finger Lakes', place: 'New York, USA', country: 'usa',
    matches: /\b(finger lakes|seneca lake|keuka lake|cayuga lake)\b/, focus: '65% 38%',
    story: 'On the slopes above Keuka Lake, the water softens the swings in temperature.',
    note: 'On Keuka’s eastern shore, vines grow in shale-rich soil that drains easily. Riesling is one of the grapes grown on those hillsides.',
    taste: 'With a Riesling, notice the first hint of sweetness. How much is still there on the finish?',
    source: 'Finger Lakes Wine Country', url: 'https://www.fingerlakeswinecountry.com/activity/keuka-springs-vineyards/',
  },
  {
    id: 'rhone', name: 'Rhône Valley', place: 'France', country: 'france',
    matches: /\brhone\b/, focus: '40% 42%',
    story: 'Follow the river south and Syrah gives way to the art of blending.',
    note: 'Syrah leads the reds in the northern Rhône. Farther south, you’ll often find it alongside Grenache and Mourvèdre.',
    taste: 'Smell the wine again after a few minutes. Do you find more fruit, herbs or pepper?',
    source: 'Inter Rhône · PDF', url: 'https://www.vins-rhone.com/sites/vignoble/files/documentation/2026-04/INTER-RHONE-ENCYCLOPEDIE-2026-EN-BAT_0.pdf#page=6',
  },
  {
    id: 'lodi', name: 'Lodi', place: 'California, USA', country: 'usa',
    matches: /\blodi\b/, focus: '62% 49%',
    story: 'Some of Lodi’s oldest Zinfandel vines look like tiny, freestanding trees.',
    note: 'Look for a low trunk with arms spreading out around the crown. Growers call this shape a head-trained vine, and pruning each one takes a practiced hand.',
    taste: 'With a Zinfandel, see if you can separate the scent of berries from the warmth you feel as you sip.',
    source: 'Lodi Winegrape Commission', url: 'https://www.lodiwine.com/blog/Head-vs--vertical-cordon-trained-old-vines--and-the-skilled-labor-behind-it',
  },
  {
    id: 'veneto', name: 'Veneto', place: 'Italy', country: 'italy',
    matches: /\b(veneto|valpolicella|soave)\b/, focus: '64% 31%',
    story: 'In Valpolicella, the grapes for Amarone spend the autumn drying after harvest.',
    note: 'The drying process is called appassimento. Winemakers wait until winter to ferment the grapes into a powerful dry red.',
    taste: 'Try an Amarone and look for dried cherry on the nose. Does the wine taste as sweet as it smells?',
    source: 'Consorzio Valpolicella', url: 'https://consorziovalpolicella.it/amarone-della-valpolicella-docg',
  },
  {
    id: 'tuscany', name: 'Tuscany', place: 'Italy', country: 'italy',
    matches: /\b(tuscany|toscana|chianti|montalcino)\b/, focus: '72% 45%',
    story: 'Every Chianti Classico starts with at least 80% Sangiovese.',
    note: 'Some producers go all the way to 100% Sangiovese. Others use the remaining share of the blend to bring in other red varieties.',
    taste: 'Try a sip with a bite of tomato pasta. How does the acidity feel alongside the sauce?',
    source: 'Consorzio Chianti Classico', url: 'https://www.chianticlassico.com/en/wine/characteristics/',
  },
];

function normalize(text: string) {
  return text.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
}

export function countryKey(country: string) {
  const key = normalize(country).replaceAll('.', '');
  if (/^(us|usa|united states( of america)?)$/.test(key)) return 'usa';
  if (/^(unknown|not known|not recorded|n\/a|-)$/.test(key)) return '';
  return key === 'italia' ? 'italy' : key;
}

export function inRegion(wine: Wine, region: typeof regions[number]) {
  const country = countryKey(wine.country);
  return wine.quantity > 0 && (!country || country === region.country) && region.matches.test(normalize(wine.region));
}

export type Evidence = Pick<ReturnType<typeof tasteProfile>['evidence'][number], 'wineId' | 'average' | 'tastings'>;

export function missingWindow(owned: Wine[]) {
  return owned.find(w => w.quantity > 0 && !w.protected && !w.sentimental && status(w) === 'Unknown');
}

export function tonightOptions(owned: Wine[], evidence: Evidence[]) {
  const ratings = new Map(evidence.map(e => [e.wineId, e.average]));
  return owned.filter(w => w.quantity > 0 && !w.protected && !w.sentimental
    && ['Drink soon', 'In its window'].includes(status(w)))
    .sort((a,b) => a.end! - b.end! || (ratings.get(b.id) ?? 0) - (ratings.get(a.id) ?? 0)
      || a.name.localeCompare(b.name) || a.id.localeCompare(b.id));
}

export function breakdown(owned: Wine[]) {
  const types = ['Red','White','Rosé','Sparkling','Dessert','Fortified','Unknown'] as const;
  return types.map(type => ({
    type, count: owned.reduce((sum, w) => sum + (w.type === type ? w.quantity : 0), 0),
  })).filter(item => item.count > 0);
}

// Keep the second story distinct from tonight's pick. Only make comparisons
// within the group named in the copy, even when the rest of the cellar is reserved.
export function cellarStory(options: Wine[], pick: Wine, evidence: Evidence[], visit: number) {
  const others = options.filter(w => w.id !== pick.id);
  const stories: { wine: Wine; title: string; copy: string }[] = [];
  const oldest = options.filter(w => vintageStatus(w) === 'Current cellar vintage')
    .sort((a,b) => a.vintage! - b.vintage!);
  if (oldest.length > 1 && oldest[0].id !== pick.id && oldest[0].vintage !== oldest.at(-1)!.vintage) {
    stories.push({ wine: oldest[0], title: 'A look back · ' + oldest[0].vintage,
      copy: 'The earliest recorded vintage among your ready, unreserved wines.' });
  }
  function sample<T>(items: T[]) {
    return items.length ? items[Math.floor(visit / 2) % items.length] : undefined;
  }
  const memory = sample(evidence.filter(e => e.tastings > 0 && others.some(w => w.id === e.wineId)));
  if (memory) {
    const wine = others.find(w => w.id === memory.wineId)!;
    stories.push({ wine, title: 'From your journal',
      copy: 'Your rating for this wine averages ' + memory.average.toFixed(1) + ' out of 5.' });
  }
  const contrast = sample(others.filter(w => w.type !== 'Unknown' && pick.type !== 'Unknown' && w.type !== pick.type));
  if (contrast) {
    const place = contrast.region || contrast.country;
    stories.push({ wine: contrast, title: 'A change of pace',
      copy: [contrast.type, place, 'In its drinking window'].filter(Boolean).join(' · ') });
  }
  const last = sample(others.filter(w => w.quantity === 1));
  if (last) stories.push({ wine: last, title: 'One bottle left',
    copy: [last.region || last.country, 'Window ends in ' + last.end + (last.windowKind === 'Estimated' ? ' (est.)' : '')].filter(Boolean).join(' · ') });
  return stories.length ? stories[visit % stories.length] : undefined;
}
