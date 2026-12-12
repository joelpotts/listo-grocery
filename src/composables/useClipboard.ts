import { readonly, ref } from 'vue';
import type { Ref } from 'vue';

/** Copies with a hidden textarea where the async clipboard API is missing or refuses. */
function writeWithTextarea(text: string): boolean {
  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.setAttribute('readonly', '');
  textarea.setAttribute('aria-hidden', 'true');
  textarea.className = 'visually-hidden';
  document.body.append(textarea);
  textarea.focus();
  textarea.select();
  try {
    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    textarea.remove();
  }
}

/** Reads and writes the clipboard with fallbacks (PLAN §8.4); read only from a user gesture. */
export function useClipboard(): {
  canRead: Readonly<Ref<boolean>>;
  write: (text: string) => Promise<boolean>;
  read: () => Promise<string | null>;
} {
  const canRead = ref(typeof navigator.clipboard?.readText === 'function');

  async function write(text: string): Promise<boolean> {
    if (typeof navigator.clipboard?.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {
        // Falls through to the textarea path: some browsers refuse without permission.
      }
    }
    return writeWithTextarea(text);
  }

  async function read(): Promise<string | null> {
    if (!canRead.value) {
      return null;
    }
    try {
      return await navigator.clipboard.readText();
    } catch {
      return null;
    }
  }

  return { canRead: readonly(canRead), write, read };
}
