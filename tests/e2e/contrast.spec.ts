import AxeBuilder from '@axe-core/playwright';

import { expect, test } from './fixtures';

// AppButton's hover and press darken text and fill together (filter: brightness). An opacity
// change used to blend the fill with the page and drop primary and secondary below AA.
const HOVERED_BUTTONS = [
  { route: '/', name: 'New list' },
  { route: '/settings', name: 'Export backup' },
  { route: '/settings', name: 'Delete all data' },
];

for (const colorScheme of ['light', 'dark'] as const) {
  test.describe(`contrast: hovered buttons (${colorScheme})`, () => {
    test.use({ colorScheme });

    for (const { route, name } of HOVERED_BUTTONS) {
      test(`contrast: "${name}" keeps AA contrast while hovered`, async ({ page }, testInfo) => {
        test.skip(testInfo.project.name !== 'Desktop Chrome', 'hover needs a mouse');
        await page.goto(route);
        const button = page.getByRole('button', { name, exact: true }).first();
        await button.hover();

        const results = await new AxeBuilder({ page }).withRules(['color-contrast']).analyze();

        const hovered = results.violations
          .flatMap((violation) => violation.nodes)
          .filter((node) => node.html.includes(name));
        expect(hovered).toEqual([]);
      });
    }
  });
}
