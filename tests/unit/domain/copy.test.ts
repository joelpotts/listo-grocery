import { describe, expect, it } from 'vitest';

import { copy } from '@/domain/copy';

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
  ])('%s', (_key, actual, expected) => {
    expect(actual).toBe(expected);
  });
});
