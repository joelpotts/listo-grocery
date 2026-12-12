import type { ImportChoice } from '@/domain/types';

const countOf = (count: number, noun: string): string =>
  `${count} ${noun}${count === 1 ? '' : 's'}`;

/** Every user-facing string (PLAN §13.3). Add new strings at the end of your area. */
export const copy = {
  // --- Common ---
  enterName: 'Enter a name.',
  nameTooLong: 'Use 80 characters or fewer.',
  noteTooLong: 'Use 200 characters or fewer.',
  itemCount: (count: number): string => {
    if (count === 0) {
      return 'No items';
    }
    return count === 1 ? '1 item' : `${count} items`;
  },
  subsectionCount: (count: number): string =>
    count === 1 ? '1 subsection' : `${count} subsections`,
  contentsEmpty: 'Empty',
  inCart: (count: number): string => `${count} in cart`,
  pageNotFound: "This page doesn't exist.",
  goToLists: 'Go to lists',
  goToLibrary: 'Go to library',
  deletedToast: (name: string): string => `Deleted ${name}`,
  close: 'Close',
  cancel: 'Cancel',
  done: 'Done',
  save: 'Save',
  delete: 'Delete',
  back: 'Back',
  charCount: (count: number, max: number): string => `${count} / ${max}`,
  moreActionsFor: (name: string): string => `More actions for ${name}`,
  reorderHandle: (name: string): string => `Reorder ${name}`,
  dragHint: 'Press Space to pick up, then use the arrow keys to move it.',
  dragPickedUp: (name: string): string =>
    `Picked up ${name}. Use the arrow keys to move it, Space to drop, Escape to cancel.`,
  dragPosition: (name: string, position: number, total: number): string =>
    `${name}, position ${position} of ${total}.`,
  dragDropped: (name: string, position: number, total: number): string =>
    `Dropped ${name} at position ${position} of ${total}.`,
  dragCancelled: (name: string, position: number, total: number): string =>
    `Cancelled. ${name} is back at position ${position} of ${total}.`,
  decreaseQuantity: (name: string): string => `Decrease quantity of ${name}`,
  increaseQuantity: (name: string): string => `Increase quantity of ${name}`,
  menu: 'Menu',
  closeMenu: 'Close menu',
  navLists: 'Lists',
  navLibrary: 'Library',
  navImport: 'Import',
  navSettings: 'Settings',
  undo: 'Undo',
  restored: 'Restored',
  undoFailed: "Couldn't undo that.",
  moveUp: 'Move up',
  moveDown: 'Move down',

  // --- Library ---
  sectionMissing: 'This section no longer exists.',
  duplicateSection: (name: string): string => `There is already a section called ${name}.`,
  duplicateSubsection: (name: string): string =>
    `There is already a subsection called ${name} here.`,
  duplicateItemInSection: (name: string): string => `${name} is already in this section.`,
  duplicateItemIn: (name: string, containerName: string): string =>
    `${name} is already in ${containerName}.`,
  libraryTitle: 'Library',
  sectionsLabel: 'Sections',
  sortAZ: 'Sort A–Z',
  sectionButton: 'Section',
  addSection: 'Add section',
  newSection: 'New section',
  editSection: 'Edit section',
  deleteSection: 'Delete section',
  nameLabel: 'Name',
  noteLabel: 'Note',
  edit: 'Edit',
  sortItemsAZ: 'Sort items A–Z',
  libraryEmpty: 'Group the things you buy into sections like Breakfast or Cleaning.',
  chooseSection: "Choose a section to see what's in it.",
  deleteSectionConfirm: (name: string, counts: { subsections: number; items: number }): string => {
    const parts: string[] = [];
    if (counts.subsections > 0) {
      parts.push(countOf(counts.subsections, 'subsection'));
    }
    if (counts.items > 0) {
      parts.push(countOf(counts.items, 'item'));
    }
    return `Delete ${name} and its ${parts.join(' and ')}?`;
  },
  itemsHeading: 'Items',
  subsectionsHeading: 'Subsections',
  subsectionButton: 'Subsection',
  addSubsection: 'Add subsection',
  newSubsection: 'New subsection',
  editSubsection: 'Edit subsection',
  deleteSubsection: 'Delete subsection',
  editItem: 'Edit item',
  moveTo: 'Move to…',
  addItemPlaceholder: 'Add item…',
  addItemTo: (name: string): string => `Add item to ${name}`,
  sectionEmpty: 'Add items here, or group them in subsections like a recipe.',
  deleteSubsectionConfirm: (name: string, items: number): string =>
    `Delete ${name} and its ${countOf(items, 'item')}?`,
  subsectionSummary: (name: string, count: number): string => `${name} · ${copy.itemCount(count)}`,
  movedToast: (item: string, target: string): string => `Moved ${item} to ${target}`,

  // --- Lists ---
  listMissing: 'This list no longer exists.',
  duplicateListItem: (name: string): string => `${name} is already on this list.`,
  defaultListBase: (day: number, month: string): string => `Shopping ${day} ${month}`,
  otherGroup: 'Other',
  listsTitle: 'Lists',
  newList: 'New list',
  archiveLink: (count: number): string => `Archive (${count})`,
  listsEmpty: 'Make a list, then add things from your library or type them in.',
  listArchived: 'List archived',
  duplicatedToast: (name: string): string => `Made a new list from ${name}`,
  deleteListTitle: 'Delete list',
  deleteListConfirm: (name: string, items: number): string =>
    `Delete ${name} and its ${items === 1 ? '1 item' : `${items} items`}?`,
  listMeta: (itemCount: number, checkedCount: number): string =>
    checkedCount > 0
      ? `${copy.itemCount(itemCount)} · ${copy.inCart(checkedCount)}`
      : copy.itemCount(itemCount),
  startShopping: 'Start shopping',
  menuDuplicate: 'Duplicate',
  menuArchive: 'Archive',
  menuRename: 'Rename',
  listNameLabel: 'List name',
  archiveBackLabel: 'Archive',
  quickAddPlaceholder: 'Add an item…',
  quickAddLabel: 'Add an item',
  listBuildEmpty: 'Add things from your library, or type them above.',
  listViewLabel: 'List view',
  viewGrouped: 'Grouped',
  viewFlat: 'Flat',
  reorderItemsLabel: 'Reorder items',
  fieldQuantity: 'Quantity',
  fieldSources: 'Sources',
  addedByHand: 'Added by hand',
  plusOne: '+1',
  mergedToast: (name: string, from?: string): string =>
    from === undefined
      ? `${name} is already on the list`
      : `${name} is already on the list (from ${from})`,
  addedToast: (name: string): string => `Added ${name}`,
  removedToast: (name: string): string => `Removed ${name}`,
  addFromLibrary: 'Add from library',
  addButton: 'Add',
  searchLibrary: 'Search your library',
  clearSearch: 'Clear search',
  addItemLabel: (name: string): string => `Add ${name}`,
  addSubsectionLabel: (name: string): string => `Add ${name}`,
  onListMark: (quantity: number): string => `✓ ×${quantity}`,
  onListLabel: (quantity: number): string => `On the list, quantity ${quantity}`,
  noLibraryMatch: (query: string): string => `Nothing in your library matches "${query}".`,
  pickerEmptyLibrary: 'Your library is empty. Add sections in your Library.',
  subsectionAddedToast: (result: {
    added: number;
    merged: number;
    subsectionName: string;
  }): string => {
    const { added, merged, subsectionName } = result;
    if (added === 0) {
      return merged === 1
        ? `1 from ${subsectionName} is already on the list`
        : `All ${merged} from ${subsectionName} are already on the list`;
    }
    return merged === 0
      ? `Added ${added} from ${subsectionName}`
      : `Added ${added} from ${subsectionName} · ${merged} already on the list`;
  },

  // --- Shopping ---
  editList: 'Edit list',
  shopProgress: (ticked: number, total: number): string => `${ticked} of ${total}`,
  inCartHeading: 'In cart',
  everythingInCart: 'Everything is in the cart.',
  finishArchive: 'Finish & archive',
  notTickedConfirm: (count: number): string =>
    `${count === 1 ? '1 item' : `${count} items`} not ticked. Archive anyway?`,

  // --- Archive ---
  archiveTitle: 'Archive',
  archivedMeta: (date: string, itemCount: number): string =>
    `Archived ${date} · ${copy.itemCount(itemCount)}`,
  archiveEmpty: 'Lists you finish shopping end up here.',
  duplicateAsNew: 'Duplicate as new list',
  restore: 'Restore',
  restoredListToast: (name: string): string => `Restored ${name}`,
  archivedBanner: (date: string): string => `Archived ${date}`,
  tickedSuffix: ' ticked',

  // --- Sharing ---
  menuShare: 'Share',
  shareTitle: (name: string): string => `Share ${name}`,
  shareOnlyUnticked: 'Only unticked items',
  shareButton: 'Share…',
  shareCopyLink: 'Copy link',
  shareSaveFile: 'Save as file',
  shareLinkCopied: 'Link copied',
  shareTooLargeForQr: 'Too large for a QR code, share the link or file instead.',
  shareTooLargeForLink: 'Too large to share as a link, save it as a file instead.',
  shareNothing: 'There is nothing to share.',
  shareQrFullScreen: 'Show QR code full screen',
  shareQrDialog: 'QR code',
  shareSystemTitle: (name: string): string => `Listo: ${name}`,
  shareSystemText: (name: string): string => `${name}, shared from Listo`,

  // --- Import ---
  importUnreadable: "This code couldn't be read. Ask for a new one.",
  importNewerVersion:
    'This was shared from a newer version of Listo. Update the app and try again.',
  importTooLarge: 'This code is too large to import.',
  importToast: (
    kind: 'list' | 'section' | 'subsection',
    choice: ImportChoice,
    name: string,
    sectionName?: string,
  ): string => {
    if (choice === 'merge') {
      return `Merged into ${name}`;
    }
    if (choice === 'replace') {
      return `Replaced ${name}`;
    }
    // PLAN §9.6, D13: `new` and `keepBoth` read the same; keepBoth's name already has its "(2)".
    if (kind === 'list') {
      return `Saved ${name}`;
    }
    return kind === 'section'
      ? `Added ${name} to the library`
      : `Added ${name} to ${sectionName ?? ''}`;
  },
  importTitle: 'Import',
  importPasteLabel: 'Paste code',
  importPaste: 'Paste',
  importContinue: 'Continue',
  importChooseFile: 'Choose a file',
  importErrors: {
    unreadable: "This code couldn't be read. Ask for a new one.",
    newer_version: 'This was shared from a newer version of Listo. Update the app and try again.',
    too_large: 'This code is too large to import.',
    notListoQr: "This QR code isn't a Listo code.",
    noQrFound: 'No QR code found in this picture.',
  },
  importTypeLabel: {
    list: 'List',
    section: 'Section',
    subsection: 'Subsection',
  },
  importSaveAsNewList: 'Save as new list',
  importAddToLibrary: 'Add to library',
  importAddToSection: 'Add to section',
  importAdd: 'Add',
  importNewSection: 'New section\u2026',
  importMerge: 'Merge',
  importReplace: 'Replace',
  importKeepBoth: 'Keep both',
  importHereHint:
    'Using Listo from your home screen? Copy the code, open Listo and paste it on the Import page.',
  importHere: 'Import here',
  importCopyCode: 'Copy code for the installed app',
  importCodeCopied: 'Code copied',
  importFailed: 'Nothing was imported. Try again.',
  importClashLine: (
    kind: 'list' | 'section' | 'subsection',
    name: string,
    sectionName?: string,
  ): string =>
    kind === 'subsection'
      ? `You already have a subsection called ${name} in ${sectionName ?? ''}.`
      : `You already have a ${kind} called ${name}.`,
  importMergeText: (name: string): string =>
    `Add the new items to your ${name} and keep everything already there.`,
  importReplaceText: (name: string): string => `Swap your ${name} for this one.`,
  importKeepBothText: (kind: 'list' | 'section' | 'subsection', name: string): string =>
    `Add this one as a new ${kind}, "${name}".`,
  importItemQuantity: (quantity: number): string => `\u00d7${quantity}`,
  importScan: 'Scan with camera',
  importUploadImage: 'Upload a QR image',
  importCameraUnavailable:
    "Can't use the camera. Upload a picture of the code or paste the code instead.",

  // --- Backup ---
  backupSaved: 'Backup saved',
  backupSaveFailed: "Couldn't save the backup. Try again.",
  importBackup: 'Import backup',
  backupTypeLabel: 'Backup',
  restoreBackupTitle: 'Restore a backup',
  replaceAllMyData: 'Replace all my data',
  mergeBackupButton: 'Merge',
  replaceAllDataTitle: 'Replace all data',
  /** PLAN §10.4 step 1; `counts` are the current data. A part that is 0 is left out (§13.2 style). */
  replaceConfirm: (counts: { sections: number; lists: number }): string => {
    const parts: string[] = [];
    if (counts.sections > 0) {
      parts.push(counts.sections === 1 ? '1 section' : `${counts.sections} sections`);
    }
    if (counts.lists > 0) {
      parts.push(counts.lists === 1 ? '1 list' : `${counts.lists} lists`);
    }
    const question = 'Replace all your data with this backup?';
    return parts.length === 0
      ? question
      : `${question} Your ${parts.join(' and ')} will be deleted. A backup of your current data is saved first.`;
  },
  replaceConfirmButton: 'Replace',
  replaceNotDone: 'Nothing was replaced. Save a backup of your current data first.',
  backupRestored: 'Backup restored',
  backupMerged: 'Backup merged',
  mergeBackupFailed: 'Nothing was merged. Try again.',

  // --- Settings ---
  settingsTitle: 'Settings',
  settingsBackup: 'Backup',
  settingsAppearance: 'Appearance',
  settingsInstall: 'Install',
  settingsData: 'Data',
  settingsAbout: 'About',
  exportBackup: 'Export backup',
  lastBackup: (date: string): string => `Last backup: ${date}`,
  lastBackupNever: 'Last backup: never',
  theme: 'Theme',
  themeSystem: 'System',
  themeLight: 'Light',
  themeDark: 'Dark',
  installed: 'Listo is installed on this device.',
  installPrompt: 'Install Listo to use it offline like an app.',
  installApp: 'Install app',
  installIos: 'In Safari, tap Share, then Add to Home Screen.',
  installBrowser: "Use your browser's install option in the address bar or menu.",
  deleteAllData: 'Delete all data',
  deleteAllDataConfirm:
    "This deletes all your lists and your whole library from this device. It can't be undone. Type delete to confirm.",
  typeDelete: 'Type delete',
  allDataDeleted: 'All data deleted',
  deleteAllDataFailed: 'Nothing was deleted. Try again.',
  aboutName: 'Listo',
  aboutVersion: (version: string, date: string): string => `Version ${version} · Built ${date}`,
  aboutPrivacy: 'Everything stays on this device. Nothing is sent anywhere unless you share it.',
  backupReminder: "You haven't backed up your lists in a while.",
  install: 'Install',
};
