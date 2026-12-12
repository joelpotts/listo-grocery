import { assertNever } from '@/domain/assertNever';
import type { Envelope } from '@/sharing/envelope';

/** How many subsections and items an envelope holds (the share sheet summary). */
export function countEnvelope(envelope: Envelope): { subsections: number; items: number } {
  switch (envelope.t) {
    case 'list':
      return { subsections: 0, items: envelope.d.i.length };
    case 'subsection':
      return { subsections: 0, items: envelope.d.i.length };
    case 'section': {
      const subsectionItems = envelope.d.s.reduce((total, node) => total + node.i.length, 0);
      return { subsections: envelope.d.s.length, items: envelope.d.i.length + subsectionItems };
    }
    default:
      return assertNever(envelope);
  }
}
