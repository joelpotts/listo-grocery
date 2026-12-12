import { z } from 'zod';

// Zod probes `new Function('')` to decide on its fast path; the CSP (no 'unsafe-eval', PLAN §14.3)
// reports that probe as a violation. Import this module before any schema is built.
z.config({ jitless: true });
