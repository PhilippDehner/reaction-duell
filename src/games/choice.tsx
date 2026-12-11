import type { Rng } from '../lib/rng';
import { pickFresh } from '../lib/seen';
import Staff from '../music/Staff';
import { noteName } from '../music/theory';
import type { ChoiceGame, ChoiceOption } from './types';
import { Big, Center, Dots, Task, type Dot } from './parts';
import { colorsFor, COLORS } from './shapes';
import { dotsFor } from './math';
import { capitalCountries } from './geo';
import { noteTask, wrongNoteName, type NoteTask } from './music';

/** Puts the correct option among the wrong ones at a random position. */
export function arrange<T>(rng: Rng, correct: T, wrong: T[], count: number): { items: T[]; correct: number } {
  const items = rng.shuffle([correct, ...wrong.slice(0, count - 1)]);
  return { items, correct: items.indexOf(correct) };
}

/* ---------- Color (choice) ---------- */

type ColorTask = 'Hintergrund' | 'Schriftfarbe' | 'Wort';

export const colorChoice: ChoiceGame<{ word: string; ink: string; bg: string; task: ColorTask }> = {
  kind: 'choice',
  id: 'colorchoice',
  name: 'Farbe (Auswahl)',
  category: 'choice',
  long: true,
  rules: 'Ein Farbwort in einer Schriftfarbe auf einem Hintergrund. Oben steht, wonach gefragt ist: Hintergrund, Schriftfarbe oder Wort. Tippt die passende Farbe an.',
  create({ rng, difficulty }) {
    const colors = colorsFor(difficulty === 1 ? 2 : 3);
    return {
      next(optionCount) {
        const [word, ink, bg] = rng.sample(colors, 3);
        const task = rng.pick(['Hintergrund', 'Schriftfarbe', 'Wort'] as const);
        const answer = task === 'Hintergrund' ? bg : task === 'Schriftfarbe' ? ink : word;
        const others = [word, ink, bg].filter((c) => c !== answer);
        const rest = rng.shuffle(COLORS.filter((c) => ![word, ink, bg].includes(c)));
        const { items, correct } = arrange(rng, answer, [...rng.shuffle(others), ...rest], optionCount);
        const options: ChoiceOption[] = items.map((c) => ({ color: c.hex }));
        return { view: { word: word.name, ink: ink.hex, bg: bg.hex, task }, options, correct, explain: `${task}: ${answer.name}` };
      },
    };
  },
  View({ view }) {
    return (
      <Center gap={2}>
        {/* not in the accent colour: it could be mistaken for one of the colours */}
        <Task plain>{view.task}?</Task>
        <div className="g-swatch" style={{ background: view.bg }}>
          <Big size={13} color={view.ink} style={{ fontWeight: 900 }}>
            {view.word}
          </Big>
        </div>
      </Center>
    );
  },
};

/* ---------- Arithmetic (choice) ---------- */

export const calcChoice: ChoiceGame<{ text: string }> = {
  kind: 'choice',
  id: 'calcchoice',
  name: 'Rechnen (Auswahl)',
  category: 'choice',
  long: true,
  rules: 'Eine Rechnung und mehrere Ergebnisse. Tippt das richtige Ergebnis an.',
  create({ rng, difficulty }) {
    return {
      next(optionCount) {
        const op = rng.pick(difficulty === 1 ? ['+', '−'] : ['+', '−', '·']);
        const max = difficulty === 1 ? 20 : difficulty === 2 ? 100 : 500;
        let a: number;
        let b: number;
        let c: number;
        if (op === '+') {
          a = rng.int(1, max - 1);
          b = rng.int(1, max - a);
          c = a + b;
        } else if (op === '−') {
          a = rng.int(2, max);
          b = rng.int(1, a - 1);
          c = a - b;
        } else {
          a = rng.int(2, difficulty === 2 ? 10 : 25);
          b = rng.int(2, difficulty === 2 ? 10 : 25);
          c = a * b;
        }
        const wrong = new Set<number>();
        const deltas = rng.shuffle([1, -1, 2, -2, 10, -10, 3, -3, 5, -5, 11, -9]);
        for (const d of deltas) if (c + d >= 0) wrong.add(c + d);
        const { items, correct } = arrange(rng, c, [...wrong], optionCount);
        return { view: { text: `${a} ${op} ${b}` }, options: items.map((n) => ({ label: String(n) })), correct, explain: `${a} ${op} ${b} = ${c}` };
      },
    };
  },
  View({ view }) {
    return (
      <Center>
        <Big size={16}>{view.text}</Big>
      </Center>
    );
  },
};

/* ---------- Capital (choice) ---------- */

export const capitalChoice: ChoiceGame<{ country: string }> = {
  kind: 'choice',
  id: 'capitalchoice',
  name: 'Hauptstadt (Auswahl)',
  category: 'choice',
  long: true,
  rules: 'Ein Land und mehrere Städte. Tippt die Hauptstadt an.',
  create({ rng, difficulty }) {
    const list = capitalCountries(difficulty);
    return {
      next(optionCount) {
        const c = pickFresh('capitalchoice', rng, list, (x) => x.code);
        const wrong = rng.shuffle(list.filter((x) => x !== c && x.capital !== c.capital)).map((x) => x.capital!);
        const { items, correct } = arrange(rng, c.capital!, wrong, optionCount);
        return { view: { country: c.name }, options: items.map((label) => ({ label })), correct, explain: `${c.name}: ${c.capital}` };
      },
    };
  },
  View({ view }) {
    return (
      <Center>
        <Big size={view.country.length > 16 ? 8 : 11}>{view.country}</Big>
      </Center>
    );
  },
};

/* ---------- Count (choice) ---------- */

export const countChoice: ChoiceGame<{ dots: Dot[] }> = {
  kind: 'choice',
  id: 'countchoice',
  name: 'Zählen (Auswahl)',
  category: 'choice',
  long: true,
  reading: true,
  rules: 'Zählt die Punkte und tippt die richtige Zahl an.',
  create({ rng, difficulty }) {
    const max = [0, 6, 10, 15][difficulty];
    return {
      next(optionCount) {
        const n = rng.int(difficulty === 1 ? 1 : 4, max);
        const wrong = rng.shuffle([n - 1, n + 1, n - 2, n + 2, n + 3, n - 3].filter((x) => x >= 1));
        const { items, correct } = arrange(rng, n, wrong, optionCount);
        return { view: { dots: dotsFor(rng, difficulty, n) }, options: items.map((x) => ({ label: String(x) })), correct, explain: `${n} Punkte` };
      },
    };
  },
  View({ view }) {
    return (
      <Center>
        <Dots dots={view.dots} size="80cqmin" />
      </Center>
    );
  },
};

/* ---------- Note (choice) ---------- */

export const noteChoice: ChoiceGame<{ task: NoteTask }> = {
  kind: 'choice',
  id: 'notechoice',
  name: 'Note (Auswahl)',
  category: 'choice',
  long: true,
  rules: 'Eine Note im Notensystem. Tippt den richtigen Notennamen an (deutsche Namen: H, B = erniedrigtes H).',
  create({ rng, difficulty }) {
    return {
      next(optionCount) {
        let task = noteTask(rng, difficulty);
        // Choice game: single notes only
        while (task.notes.length > 1) task = noteTask(rng, difficulty);
        const wrong = new Set<string>();
        for (let i = 0; i < 40 && wrong.size < optionCount - 1; i++) wrong.add(wrongNoteName(rng, task, difficulty));
        const { items, correct } = arrange(rng, task.name, [...wrong], optionCount);
        return { view: { task }, options: items.map((label) => ({ label })), correct, explain: `Richtig: ${noteName(task.notes[0])}` };
      },
    };
  },
  View({ view }) {
    return (
      <Center>
        <div className="g-staff" style={{ width: '90%' }}>
          <Staff clef={view.task.clef} groups={[view.task.notes]} />
        </div>
      </Center>
    );
  },
};
