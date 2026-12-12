import { expect } from '@playwright/test';
import type { Page } from '@playwright/test';

interface CopyCapture {
  __copiedText?: string;
}

/**
 * Records every copy: call it **before the first `page.goto`** of the test. Wraps
 * `navigator.clipboard.writeText` (stores the text, then calls the original and swallows its
 * rejection, so a missing permission doesn't fail the copy) and `document.execCommand('copy')`
 * (stores the value of the focused textarea). The text is on `window.__copiedText`.
 */
export async function captureCopiedText(page: Page): Promise<void> {
  await page.addInitScript(() => {
    const capture = window as unknown as CopyCapture;
    const clipboard = navigator.clipboard as Clipboard | undefined;
    const originalWriteText = clipboard?.writeText.bind(clipboard);
    if (clipboard !== undefined && originalWriteText !== undefined) {
      clipboard.writeText = async (text: string): Promise<void> => {
        capture.__copiedText = text;
        try {
          await originalWriteText(text);
        } catch {
          // No clipboard permission in this project: the capture is what the test needs.
        }
      };
    }
    const originalExecCommand = document.execCommand.bind(document);
    document.execCommand = (command: string, showUi?: boolean, value?: string): boolean => {
      if (command === 'copy' && document.activeElement instanceof HTMLTextAreaElement) {
        capture.__copiedText = document.activeElement.value;
      }
      return originalExecCommand(command, showUi, value);
    };
  });
}

/**
 * Opens the menu by its accessible name ("More actions for Dinner"), chooses Share, presses Copy
 * link, waits for the "Link copied" toast and returns the copied link. Needs `captureCopiedText`
 * before the first `page.goto`; leaves the share sheet open.
 */
export async function copyShareLink(page: Page, menuButtonName: string): Promise<string> {
  // From 1024 px the Library shows a row menu and a header menu with the same name: either shares.
  await page.getByRole('button', { name: menuButtonName }).first().click();
  await page.getByRole('menuitem', { name: 'Share' }).click();
  const sheet = page.getByRole('dialog', { name: /^Share / });
  await sheet.getByRole('button', { name: 'Copy link' }).click();
  await expect(page.getByRole('status')).toContainText('Link copied');
  const copied = await page.evaluate(() => (window as unknown as CopyCapture).__copiedText);
  expect(copied).toBeDefined();
  return copied ?? '';
}
