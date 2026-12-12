import { describe, expect, it } from 'vitest';

import { copy } from '@/domain/copy';
import type { ImportChoice } from '@/domain/types';

type ImportKind = 'list' | 'section' | 'subsection';

describe('copy', () => {
  it.each([
    ['enterName', copy.enterName, 'Enter a name.'],
    ['nameTooLong', copy.nameTooLong, 'Use 80 characters or fewer.'],
    ['noteTooLong', copy.noteTooLong, 'Use 200 characters or fewer.'],
    ['contentsEmpty', copy.contentsEmpty, 'Empty'],
    ['pageNotFound', copy.pageNotFound, "This page doesn't exist."],
    ['goToLists', copy.goToLists, 'Go to lists'],
    ['goToLibrary', copy.goToLibrary, 'Go to library'],
    ['listMissing', copy.listMissing, 'This list no longer exists.'],
    ['undo', copy.undo, 'Undo'],
    ['restored', copy.restored, 'Restored'],
    ['undoFailed', copy.undoFailed, "Couldn't undo that."],
    ['sectionMissing', copy.sectionMissing, 'This section no longer exists.'],
  ])('%s', (_key, actual, expected) => {
    expect(actual).toBe(expected);
  });

  it.each([
    ['itemCount(0)', copy.itemCount(0), 'No items'],
    ['itemCount(1)', copy.itemCount(1), '1 item'],
    ['itemCount(12)', copy.itemCount(12), '12 items'],
    ['subsectionCount(1)', copy.subsectionCount(1), '1 subsection'],
    ['subsectionCount(2)', copy.subsectionCount(2), '2 subsections'],
    ['inCart(3)', copy.inCart(3), '3 in cart'],
    ['shopProgress', copy.shopProgress(1, 6), '1 of 6'],
    ['notTickedConfirm(3)', copy.notTickedConfirm(3), '3 items not ticked. Archive anyway?'],
    ['notTickedConfirm(1)', copy.notTickedConfirm(1), '1 item not ticked. Archive anyway?'],
    ['deletedToast', copy.deletedToast('Dinner'), 'Deleted Dinner'],
    [
      'duplicateSection',
      copy.duplicateSection('Dinner'),
      'There is already a section called Dinner.',
    ],
    [
      'duplicateSubsection',
      copy.duplicateSubsection('Risotto'),
      'There is already a subsection called Risotto here.',
    ],
    [
      'duplicateItemInSection',
      copy.duplicateItemInSection('Rice'),
      'Rice is already in this section.',
    ],
    ['duplicateItemIn', copy.duplicateItemIn('Rice', 'Risotto'), 'Rice is already in Risotto.'],
    ['duplicateListItem', copy.duplicateListItem('Rice'), 'Rice is already on this list.'],
    ['defaultListBase', copy.defaultListBase(9, 'Dec'), 'Shopping 9 Dec'],
    ['archiveLink', copy.archiveLink(1), 'Archive (1)'],
    [
      'duplicatedToast',
      copy.duplicatedToast('Shopping 9 Dec'),
      'Made a new list from Shopping 9 Dec',
    ],
    [
      'deleteListConfirm',
      copy.deleteListConfirm('Shopping 9 Dec', 12),
      'Delete Shopping 9 Dec and its 12 items?',
    ],
    [
      'deleteListConfirm (one)',
      copy.deleteListConfirm('Shopping 9 Dec', 1),
      'Delete Shopping 9 Dec and its 1 item?',
    ],
    ['addItemTo', copy.addItemTo('Risotto'), 'Add item to Risotto'],
    ['subsectionSummary', copy.subsectionSummary('Risotto', 3), 'Risotto · 3 items'],
    ['subsectionSummary (none)', copy.subsectionSummary('Pasta', 0), 'Pasta · No items'],
    [
      'deleteSubsectionConfirm',
      copy.deleteSubsectionConfirm('Risotto', 3),
      'Delete Risotto and its 3 items?',
    ],
    [
      'deleteSubsectionConfirm (one)',
      copy.deleteSubsectionConfirm('Risotto', 1),
      'Delete Risotto and its 1 item?',
    ],
    ['movedToast', copy.movedToast('Rice', 'Pasta'), 'Moved Rice to Pasta'],
    ['listMeta', copy.listMeta(6, 1), '6 items · 1 in cart'],
    ['listMeta (one)', copy.listMeta(1, 0), '1 item'],
    ['listMeta (none)', copy.listMeta(0, 0), 'No items'],
  ])('%s', (_key, actual, expected) => {
    expect(actual).toBe(expected);
  });

  it.each<[ImportKind, ImportChoice, string, string | undefined, string]>([
    ['list', 'new', 'Shopping 9 Dec', undefined, 'Saved Shopping 9 Dec'],
    ['list', 'merge', 'Shopping 9 Dec', undefined, 'Merged into Shopping 9 Dec'],
    ['list', 'replace', 'Shopping 9 Dec', undefined, 'Replaced Shopping 9 Dec'],
    ['list', 'keepBoth', 'Shopping 9 Dec (2)', undefined, 'Saved Shopping 9 Dec (2)'],
    ['section', 'new', 'Dinner', undefined, 'Added Dinner to the library'],
    ['section', 'merge', 'Dinner', undefined, 'Merged into Dinner'],
    ['section', 'replace', 'Dinner', undefined, 'Replaced Dinner'],
    ['section', 'keepBoth', 'Dinner (2)', undefined, 'Added Dinner (2) to the library'],
    ['subsection', 'new', 'Risotto', 'Dinner', 'Added Risotto to Dinner'],
    ['subsection', 'merge', 'Risotto', 'Dinner', 'Merged into Risotto'],
    ['subsection', 'replace', 'Risotto', 'Dinner', 'Replaced Risotto'],
    ['subsection', 'keepBoth', 'Risotto (2)', 'Dinner', 'Added Risotto (2) to Dinner'],
  ])('importToast(%s, %s)', (kind, choice, name, sectionName, expected) => {
    expect(copy.importToast(kind, choice, name, sectionName)).toBe(expected);
  });

  it.each([
    [
      { added: 4, merged: 2, subsectionName: 'Risotto' },
      'Added 4 from Risotto · 2 already on the list',
    ],
    [{ added: 4, merged: 0, subsectionName: 'Risotto' }, 'Added 4 from Risotto'],
    [{ added: 1, merged: 0, subsectionName: 'Risotto' }, 'Added 1 from Risotto'],
    [
      { added: 0, merged: 6, subsectionName: 'Risotto' },
      'All 6 from Risotto are already on the list',
    ],
    [{ added: 0, merged: 1, subsectionName: 'Risotto' }, '1 from Risotto is already on the list'],
  ])('subsectionAddedToast(%j)', (result, expected) => {
    expect(copy.subsectionAddedToast(result)).toBe(expected);
  });

  it('words the picker labels', () => {
    expect(copy.addItemLabel('Rice')).toBe('Add Rice');
    expect(copy.addSubsectionLabel('Risotto')).toBe('Add Risotto');
    expect(copy.onListMark(2)).toBe('✓ ×2');
    expect(copy.onListLabel(2)).toBe('On the list, quantity 2');
    expect(copy.noLibraryMatch('xyz')).toBe('Nothing in your library matches "xyz".');
  });

  it.each([
    [
      { sections: 8, lists: 5 },
      'Replace all your data with this backup? Your 8 sections and 5 lists will be deleted. A backup of your current data is saved first.',
    ],
    [
      { sections: 2, lists: 0 },
      'Replace all your data with this backup? Your 2 sections will be deleted. A backup of your current data is saved first.',
    ],
    [
      { sections: 0, lists: 3 },
      'Replace all your data with this backup? Your 3 lists will be deleted. A backup of your current data is saved first.',
    ],
    [{ sections: 0, lists: 0 }, 'Replace all your data with this backup?'],
    [
      { sections: 1, lists: 1 },
      'Replace all your data with this backup? Your 1 section and 1 list will be deleted. A backup of your current data is saved first.',
    ],
  ])('replaceConfirm(%j)', (counts, expected) => {
    expect(copy.replaceConfirm(counts)).toBe(expected);
  });
});
