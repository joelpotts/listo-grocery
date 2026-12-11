import { compressToEncodedURIComponent } from 'lz-string';

import type { ListEnvelope, SectionEnvelope, SubsectionEnvelope } from '@/sharing/envelope';

/** The PLAN §9.1 example list (invented data). */
export const listEnvelope: ListEnvelope = {
  v: 1,
  t: 'list',
  d: {
    n: 'Shopping 9 Dec',
    i: [
      ['Milk', 2],
      [
        'Parmesan',
        1,
        '',
        [
          ['Dinner', 'Risotto'],
          ['Dinner', 'Pasta'],
        ],
      ],
    ],
  },
};
export const listJson =
  '{"v":1,"t":"list","d":{"n":"Shopping 9 Dec","i":[["Milk",2],["Parmesan",1,"",[["Dinner","Risotto"],["Dinner","Pasta"]]]]}}';
export const listCode = `1.${compressToEncodedURIComponent(listJson)}`;

export const sectionEnvelope: SectionEnvelope = {
  v: 1,
  t: 'section',
  d: {
    n: 'Dinner',
    i: [],
    s: [
      { n: 'Risotto', i: [['Rice'], ['Chicken stock'], ['Parmesan']] },
      { n: 'Pasta', i: [['Spaghetti'], ['Parmesan']] },
    ],
  },
};

export const subsectionEnvelope: SubsectionEnvelope = {
  v: 1,
  t: 'subsection',
  d: { n: 'Risotto', i: [['Rice'], ['Chicken stock'], ['Parmesan']] },
};

/** Makes a code from any JSON text, the way the encoder does. */
export const codeFromJson = (json: string): string => `1.${compressToEncodedURIComponent(json)}`;
