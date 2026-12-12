import type { BrowserContext, ConsoleMessage, Page } from '@playwright/test';

/** What the guard saw during one test. */
export interface GuardReport {
  consoleMessages: string[];
  pageErrors: string[];
  cspViolations: string[];
  foreignRequests: string[];
}

export interface Guards {
  /** Throws a readable error when the report holds anything. */
  assertClean(options: { allowConsoleErrors: boolean }): Promise<void>;
}

const CSP_WARNING_TEXT = 'Content Security Policy';
const ALLOWED_PROTOCOLS = ['data:', 'blob:'];
const CSP_BINDING = '__reportCspViolation';

interface CspViolation {
  violatedDirective: string;
  blockedURI: string;
}

/**
 * Runs in every document before its own scripts: records `securitypolicyviolation`
 * events in `window.__cspViolations` and reports them to the test process, which
 * keeps them across navigations.
 */
function installCspListener(binding: string): void {
  const violations: CspViolation[] = [];
  (window as unknown as { __cspViolations: CspViolation[] }).__cspViolations = violations;
  document.addEventListener('securitypolicyviolation', (event) => {
    const violation = { violatedDirective: event.violatedDirective, blockedURI: event.blockedURI };
    violations.push(violation);
    const report = (window as unknown as Record<string, (value: CspViolation) => void>)[binding];
    report?.(violation);
  });
}

function isGuardedConsoleMessage(message: ConsoleMessage): boolean {
  if (message.type() === 'error') return true;
  return message.type() === 'warning' && message.text().includes(CSP_WARNING_TEXT);
}

/**
 * Starts watching every page of the context. Collects console errors, page
 * errors, CSP violations and requests to another origin than `appOrigin`
 * (PLAN §14.1; `data:` and `blob:` are allowed).
 */
export async function startGuards(context: BrowserContext, appOrigin: string): Promise<Guards> {
  const report: GuardReport = {
    consoleMessages: [],
    pageErrors: [],
    cspViolations: [],
    foreignRequests: [],
  };

  await context.exposeFunction(CSP_BINDING, (violation: CspViolation) => {
    report.cspViolations.push(`${violation.violatedDirective} blocked ${violation.blockedURI}`);
  });
  await context.addInitScript(installCspListener, CSP_BINDING);

  const watchPage = (page: Page): void => {
    page.on('console', (message) => {
      if (isGuardedConsoleMessage(message)) {
        report.consoleMessages.push(`[${message.type()}] ${message.text()}`);
      }
    });
    page.on('pageerror', (error) => report.pageErrors.push(error.message));
  };
  context.pages().forEach(watchPage);
  context.on('page', watchPage);

  context.on('request', (request) => {
    const url = new URL(request.url());
    if (ALLOWED_PROTOCOLS.includes(url.protocol) || url.origin === appOrigin) return;
    report.foreignRequests.push(request.url());
  });

  return {
    async assertClean({ allowConsoleErrors }) {
      const problems = collectProblems(report, allowConsoleErrors);
      if (problems.length > 0) {
        throw new Error(
          `The guard saw problems:\n${problems.map((line) => `  - ${line}`).join('\n')}`,
        );
      }
    },
  };
}

function collectProblems(report: GuardReport, allowConsoleErrors: boolean): string[] {
  const problems: string[] = [];
  if (!allowConsoleErrors) {
    problems.push(...report.consoleMessages.map((text) => `console ${text}`));
  }
  problems.push(...report.pageErrors.map((text) => `page error: ${text}`));
  problems.push(...report.cspViolations.map((text) => `CSP violation: ${text}`));
  problems.push(...report.foreignRequests.map((url) => `request to another origin: ${url}`));
  return problems;
}
