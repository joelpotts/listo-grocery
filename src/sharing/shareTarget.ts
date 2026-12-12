import type { ID } from '@/domain/types';

/** What a share sheet shares: a whole list, a section with its subsections, or one subsection. */
export type ShareTarget =
  { kind: 'list'; id: ID } | { kind: 'section'; id: ID } | { kind: 'subsection'; id: ID };
