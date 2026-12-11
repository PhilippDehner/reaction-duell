import type { AnimalSound } from '../lib/audio';

/** Animals with image (MDI icon) and recorded sound (public/sounds/animals). */
export interface Animal {
  id: AnimalSound;
  name: string;
  icon: string;
  level: 1 | 2 | 3;
  /** Similar-sounding animals (used on "schwer") */
  similar: AnimalSound[];
}

export const ANIMALS: Animal[] = [
  { id: 'dog', name: 'Hund', icon: 'dog', level: 1, similar: ['pig'] },
  { id: 'cat', name: 'Katze', icon: 'cat', level: 1, similar: ['sheep'] },
  { id: 'cow', name: 'Kuh', icon: 'cow', level: 1, similar: ['sheep', 'pig'] },
  { id: 'pig', name: 'Schwein', icon: 'pig', level: 1, similar: ['cow'] },
  { id: 'duck', name: 'Ente', icon: 'duck', level: 1, similar: ['turkey', 'bird'] },
  { id: 'sheep', name: 'Schaf', icon: 'sheep', level: 1, similar: ['cow'] },
  { id: 'owl', name: 'Eule', icon: 'owl', level: 2, similar: ['bird', 'turkey'] },
  { id: 'bee', name: 'Biene', icon: 'bee', level: 2, similar: ['owl'] },
  { id: 'donkey', name: 'Esel', icon: 'donkey', level: 2, similar: ['horse'] },
  { id: 'horse', name: 'Pferd', icon: 'horse', level: 2, similar: ['donkey'] },
  { id: 'bird', name: 'Vogel', icon: 'bird', level: 2, similar: ['owl', 'duck', 'turkey'] },
  { id: 'elephant', name: 'Elefant', icon: 'elephant', level: 3, similar: ['horse', 'donkey'] },
  { id: 'turkey', name: 'Truthahn', icon: 'turkey', level: 3, similar: ['duck', 'bird', 'owl'] },
];
