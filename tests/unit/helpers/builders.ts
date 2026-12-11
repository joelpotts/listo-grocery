import { createItem, createSection, createSubsection } from '@/db/libraryRepo';
import { PATH_SEPARATOR } from '@/domain/format';
import type { LibraryItem, Result, Section, Subsection } from '@/domain/types';

/** A string[] is a section's direct items; an object maps subsection names to items ('' = direct). */
export type LibrarySeed = Record<string, string[] | Record<string, string[]>>;

/** What `seedLibrary` created: sections by name, subsections by "Section › Subsection", items in creation order. */
export interface SeededLibrary {
  sections: Record<string, Section>;
  subsections: Record<string, Subsection>;
  items: LibraryItem[];
}

function unwrap<T>(result: Result<T>): T {
  if (!result.ok) {
    throw new Error(`seedLibrary: ${result.error.message}`);
  }
  return result.value;
}

/** Builds a library through the repo, in object order. Throws when the repo rejects a name. */
export async function seedLibrary(seed: LibrarySeed): Promise<SeededLibrary> {
  const library: SeededLibrary = { sections: {}, subsections: {}, items: [] };

  for (const [sectionName, contents] of Object.entries(seed)) {
    const section = unwrap(await createSection({ name: sectionName }));
    library.sections[sectionName] = section;
    const groups = Array.isArray(contents) ? { '': contents } : contents;

    for (const [subsectionName, itemNames] of Object.entries(groups)) {
      let subsectionId: string | null = null;
      if (subsectionName !== '') {
        const subsection = unwrap(await createSubsection(section.id, { name: subsectionName }));
        library.subsections[`${sectionName}${PATH_SEPARATOR}${subsectionName}`] = subsection;
        subsectionId = subsection.id;
      }
      for (const name of itemNames) {
        const container = { sectionId: section.id, subsectionId };
        library.items.push(unwrap(await createItem(container, { name })));
      }
    }
  }
  return library;
}
