import type { Rng } from '../lib/rng';
import type { Difficulty } from '../lib/settings';
import { pickFresh } from '../lib/seen';
import Icon from '../components/Icon';
import { countriesFor, flagUrl, SIMILAR_FLAGS, type Country } from '../data/countries';
import type { StreamGame } from './types';
import { Big, Center, Task } from './parts';

export function Flag({ code, width = '62cqmin' }: { code: string; width?: string }) {
  return <img className="g-flag" src={flagUrl(code)} alt="" style={{ width }} draggable={false} />;
}

/* ---------- Flag ---------- */

export const flag: StreamGame<{ code: string; name: string }> = {
  kind: 'stream',
  id: 'flag',
  name: 'Flagge',
  category: 'geo',
  rules: 'Eine Flagge und ein Ländername. Tippt, wenn beide zusammenpassen.',
  create({ rng, difficulty }) {
    const list = countriesFor(difficulty);
    const codes = new Set(list.map((c) => c.code));
    return {
      next(wantHit) {
        const c = pickFresh('flag', rng, list, (x) => x.code);
        if (wantHit) return { view: { code: c.code, name: c.name }, hit: true };
        let other: Country | undefined;
        if (difficulty === 3 && rng.chance(0.7)) {
          const group = SIMILAR_FLAGS.find((g) => g.includes(c.code));
          const sim = group?.filter((x) => x !== c.code && codes.has(x)) ?? [];
          if (sim.length) other = list.find((x) => x.code === rng.pick(sim));
        }
        other ??= rng.pick(list.filter((x) => x !== c));
        return { view: { code: c.code, name: other.name }, hit: false, explain: `Das ist ${c.name}.` };
      },
    };
  },
  View({ view }) {
    return (
      <Center gap={5}>
        <Flag code={view.code} />
        <Big size={view.name.length > 16 ? 7 : 10}>{view.name}</Big>
      </Center>
    );
  },
};

/* ---------- Capital ---------- */

export function capitalCountries(d: Difficulty): Country[] {
  return countriesFor(d).filter((c) => c.capital !== null);
}

export const capital: StreamGame<{ country: string; city: string }> = {
  kind: 'stream',
  id: 'capital',
  name: 'Hauptstadt',
  category: 'geo',
  reading: true,
  rules: 'Ein Land und eine Stadt. Tippt, wenn die Stadt die Hauptstadt des Landes ist.',
  create({ rng, difficulty }) {
    const list = capitalCountries(difficulty);
    return {
      next(wantHit) {
        const c = pickFresh('capital', rng, list, (x) => x.code);
        const other = wantHit ? c : rng.pick(list.filter((x) => x.capital !== c.capital));
        return {
          view: { country: c.name, city: other.capital! },
          hit: wantHit,
          explain: wantHit ? undefined : `Hauptstadt: ${c.capital}`,
        };
      },
    };
  },
  View({ view }) {
    return (
      <Center gap={4}>
        <Big size={view.country.length > 16 ? 7 : 10}>{view.country}</Big>
        <Icon name="map-marker" size="10cqmin" style={{ opacity: 0.5 }} />
        <Big size={view.city.length > 14 ? 7 : 10}>{view.city}</Big>
      </Center>
    );
  },
};

/* ---------- Population / area ---------- */

/** Minimum ratio between the two countries per difficulty (differences get smaller but stay clear). */
export const MIN_RATIO: Record<Difficulty, number> = { 1: 4, 2: 2, 3: 1.3 };

export function comparePair(rng: Rng, list: Country[], key: 'pop' | 'area', d: Difficulty): [Country, Country] {
  const min = MIN_RATIO[d];
  const max = d === 1 ? Infinity : d === 2 ? 8 : 2.5;
  for (let i = 0; i < 500; i++) {
    const [a, b] = rng.sample(list, 2);
    const r = Math.max(a[key], b[key]) / Math.min(a[key], b[key]);
    if (r >= min && r <= max) return [a, b];
  }
  const [a, b] = rng.sample(list, 2);
  return [a, b];
}

function formatPop(m: number): string {
  if (m >= 1) return `${m.toLocaleString('de-DE', { maximumFractionDigits: 1 })} Mio.`;
  return `${Math.round(m * 1000).toLocaleString('de-DE')} Tsd.`;
}

function formatArea(a: number): string {
  return `${Math.round(a).toLocaleString('de-DE')} km²`;
}

function compareGame(id: string, name: string, key: 'pop' | 'area', label: string): StreamGame<{ a: string; b: string; sign: '<' | '>' }> {
  const fmt = key === 'pop' ? formatPop : formatArea;
  return {
    kind: 'stream',
    id,
    name,
    category: 'geo',
    reading: true,
    rules: `Zwei Länder mit < oder >. Tippt, wenn der Vergleich der ${label} stimmt.`,
    create({ rng, difficulty }) {
      const list = countriesFor(difficulty);
      return {
        next(wantHit) {
          const [a, b] = comparePair(rng, list, key, difficulty);
          const truth = a[key] > b[key] ? '>' : '<';
          const sign = wantHit ? truth : truth === '>' ? '<' : '>';
          return {
            view: { a: a.name, b: b.name, sign },
            hit: wantHit,
            explain: `${a.name}: ${fmt(a[key])} · ${b.name}: ${fmt(b[key])}`,
          };
        },
      };
    },
    View({ view }) {
      const size = Math.max(view.a.length, view.b.length) > 16 ? 7 : 9.5;
      return (
        <Center gap={3}>
          <Task>{label}</Task>
          <Big size={size}>{view.a}</Big>
          <Big size={22}>{view.sign}</Big>
          <Big size={size}>{view.b}</Big>
        </Center>
      );
    },
  };
}

export const population = compareGame('population', 'Einwohner', 'pop', 'Einwohner');
export const area = compareGame('area', 'Fläche', 'area', 'Fläche');

/* ---------- Compass ---------- */

export const DIRECTIONS = [
  'Nord', 'Nord-Nordost', 'Nordost', 'Ost-Nordost', 'Ost', 'Ost-Südost', 'Südost', 'Süd-Südost',
  'Süd', 'Süd-Südwest', 'Südwest', 'West-Südwest', 'West', 'West-Nordwest', 'Nordwest', 'Nord-Nordwest',
];

export const compass: StreamGame<{ dir: number; name: string }> = {
  kind: 'stream',
  id: 'compass',
  name: 'Himmelsrichtung',
  category: 'geo',
  rules: 'Ein Pfeil und eine Himmelsrichtung. Oben (von euch aus gesehen) ist Norden. Tippt, wenn der Pfeil in die genannte Richtung zeigt.',
  create({ rng, difficulty }) {
    const stepSize = difficulty === 1 ? 4 : difficulty === 2 ? 2 : 1;
    const dirs = DIRECTIONS.map((_, i) => i).filter((i) => i % stepSize === 0);
    return {
      next(wantHit) {
        const dir = rng.pick(dirs);
        let shown = dir;
        if (!wantHit) {
          const near = dirs.filter((d) => d !== dir && Math.min((d - dir + 16) % 16, (dir - d + 16) % 16) <= stepSize * 2);
          shown = difficulty === 3 && rng.chance(0.7) ? rng.pick(near) : rng.pick(dirs.filter((d) => d !== dir));
        }
        return { view: { dir, name: DIRECTIONS[shown] }, hit: wantHit, explain: `Der Pfeil zeigt nach ${DIRECTIONS[dir]}.` };
      },
    };
  },
  View({ view }) {
    return (
      <Center gap={4}>
        <Icon name="navigation" size="42cqmin" rotate={view.dir * 22.5} color="var(--accent)" />
        <Big size={view.name.length > 10 ? 8.5 : 11}>{view.name}</Big>
      </Center>
    );
  },
};
