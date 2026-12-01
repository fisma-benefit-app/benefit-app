import {
  deleteFunctionalComponent,
  fetchProject,
  updateProject,
} from "../api/project.ts";
import { parseEuropeanNumber } from "./csvImportUtils.ts";
import { createSubComponents } from "./fc-service-functions.ts";
import type {
  MLAsubComponent,
  Project,
  TGenericComponent,
  TGenericComponentNoId,
} from "./types.ts";

type ImportedComponent = TGenericComponentNoId & {
  id: number | null;
  subComponentType: MLAsubComponent["subComponentType"] | null;
  isReadonly: boolean;
};

export type ImportedParentPayload = ImportedComponent & {
  subComponents: ImportedComponent[];
};

type CsvRow = Record<string, string>;

// The export writes the version column with the UI language's header.
const VERSION_HEADERS = ["Version", "Versio"];

const getRowVersion = (row: CsvRow) => {
  const header = VERSION_HEADERS.find((h) => row[h]?.trim());
  const version = header ? parseInt(row[header], 10) : NaN;
  return isNaN(version) ? null : version;
};

/**
 * Splits the CSV rows into one group per project version, oldest first.
 * A CSV without a version column (exported before versions were included)
 * is imported as a single version.
 */
export const groupRowsByVersion = (rows: CsvRow[]): CsvRow[][] => {
  const groups = new Map<number, CsvRow[]>();
  for (const row of rows) {
    const version = getRowVersion(row);
    if (version === null) continue;
    groups.set(version, [...(groups.get(version) ?? []), row]);
  }

  if (groups.size === 0) return [rows];
  return [...groups.entries()]
    .sort(([a], [b]) => a - b)
    .map(([, versionRows]) => versionRows);
};

const toComponent = (
  row: CsvRow,
  overrides: Partial<ImportedComponent>,
): ImportedComponent => ({
  id: null,
  title: row["Title"].trim(),
  description: row["Description/Comments"]?.trim() || null,
  className: (row["Class Name"]?.trim() ||
    null) as TGenericComponentNoId["className"],
  componentType: (row["Component Type"]?.trim() ||
    null) as TGenericComponentNoId["componentType"],
  dataElements: parseInt(row["Data Elements"]) || 0,
  readingReferences: parseInt(row["Reading References"]) || 0,
  writingReferences: parseInt(row["Writing References"]) || 0,
  operations: parseInt(row["Operations"]) || 0,
  degreeOfCompletion: parseEuropeanNumber(row["Degree Of Completion"]),
  functionalMultiplier: 1,
  previousFCId: null,
  orderPosition: 0,
  isMLA: false,
  parentFCId: null,
  subComponentType: null,
  isReadonly: false,
  ...overrides,
});

/**
 * Turns the CSV rows of one version into parent components, each carrying
 * its MLA subcomponents.
 */
export const buildImportedParents = (
  rows: CsvRow[],
): ImportedParentPayload[] => {
  const childTitles = new Set(
    rows.flatMap((row) =>
      row["subComponents"]
        ? row["subComponents"].split(",").map((title) => title.trim())
        : [],
    ),
  );
  const parentRows = rows.filter((row) => {
    const title = row["Title"]?.trim();
    return (
      Boolean(title) &&
      !childTitles.has(title) &&
      (!row["subComponentType"] || row["subComponentType"].trim() === "")
    );
  });

  const usedChildRowIndexes = new Set<number>();

  return parentRows.map((parentRow) => {
    const subTitles = parentRow["subComponents"]?.trim()
      ? parentRow["subComponents"].split(",").map((s) => s.trim())
      : [];

    let subComponents = subTitles
      .map((subTitle) => {
        const childRowIndex = rows.findIndex(
          (row, rowIndex) =>
            !usedChildRowIndexes.has(rowIndex) &&
            row["Title"]?.trim() === subTitle,
        );
        if (childRowIndex === -1) return null;
        usedChildRowIndexes.add(childRowIndex);
        const childRow = rows[childRowIndex];
        return toComponent(childRow, {
          subComponentType: (childRow["subComponentType"]?.trim() ||
            null) as ImportedComponent["subComponentType"],
          isReadonly: true,
        });
      })
      .filter((sub): sub is ImportedComponent => sub !== null);

    const parent = toComponent(parentRow, {});

    // The CSV names the subcomponents but their rows are missing: regenerate them.
    if (subComponents.length === 0 && subTitles.length > 0) {
      subComponents = createSubComponents({
        ...parent,
        id: 0,
        subComponents: [],
      } as TGenericComponent).map((subComponent) => ({
        ...subComponent,
        id: null,
        parentFCId: null,
      }));
    }

    return { ...parent, isMLA: subComponents.length > 0, subComponents };
  });
};

// Reuses the existing subcomponent of the same MLA type, so its link to the
// previous version (previousFCId) is kept.
const mergeSubComponents = (
  importedSubs: ImportedComponent[],
  existingParent: TGenericComponent,
) => {
  const unusedSubs = [...(existingParent.subComponents ?? [])];
  return importedSubs.map((sub) => {
    const index = unusedSubs.findIndex(
      (existing) => existing.subComponentType === sub.subComponentType,
    );
    const existing = index === -1 ? null : unusedSubs.splice(index, 1)[0];
    return {
      ...sub,
      id: existing?.id ?? null,
      previousFCId: existing?.previousFCId ?? null,
      parentFCId: existingParent.id,
    };
  });
};

/**
 * Makes the components of the project (version) match the imported ones.
 *
 * A new version starts as a copy of the previous one. Components with the same
 * title as an imported one are updated in place, so the version comparison
 * still links them to the previous version; the rest are deleted, and the
 * imported components without a match are added.
 */
export const saveImportedComponents = async (
  sessionToken: string | null,
  projectId: number,
  importedParents: ImportedParentPayload[],
) => {
  const project: Project = await fetchProject(sessionToken, projectId);

  const unusedParents = project.functionalComponents.filter(
    (component) => component.parentFCId == null,
  );
  const matchedIds = importedParents.map((imported) => {
    const index = unusedParents.findIndex(
      (existing) => existing.title === imported.title,
    );
    return index === -1 ? null : unusedParents.splice(index, 1)[0].id;
  });

  for (const leftover of unusedParents) {
    await deleteFunctionalComponent(sessionToken, leftover.id, projectId);
  }
  const current: Project =
    unusedParents.length > 0
      ? await fetchProject(sessionToken, projectId)
      : project;
  const currentById = new Map(
    current.functionalComponents.map((component) => [component.id, component]),
  );

  // 1. Update the matched components and add the new ones. A new parent needs
  //    an id before its subcomponents can be attached, so they wait for step 2.
  const firstPass = importedParents.map((imported, index) => {
    const matchId = matchedIds[index];
    const match = matchId === null ? undefined : currentById.get(matchId);
    if (!match) return { ...imported, orderPosition: index, subComponents: [] };
    return {
      ...imported,
      id: match.id,
      previousFCId: match.previousFCId,
      orderPosition: index,
      subComponents: mergeSubComponents(imported.subComponents, match),
    };
  });
  await updateProject(sessionToken, {
    ...current,
    functionalComponents: firstPass as unknown as TGenericComponent[],
  });

  const newParentsWithSubs = importedParents.filter(
    (imported, index) =>
      matchedIds[index] === null && imported.subComponents.length > 0,
  );
  if (newParentsWithSubs.length === 0) return;

  // 2. Attach the subcomponents of the newly added parents.
  const saved: Project = await fetchProject(sessionToken, projectId);
  const pending = [...newParentsWithSubs];
  const secondPass = saved.functionalComponents.map((component) => {
    if (matchedIds.includes(component.id)) return component;
    const index = pending.findIndex(
      (imported) => imported.title === component.title,
    );
    if (index === -1) return component;
    const [imported] = pending.splice(index, 1);
    return {
      ...component,
      isMLA: true,
      subComponents: imported.subComponents.map((sub) => ({
        ...sub,
        parentFCId: component.id,
      })),
    };
  });
  await updateProject(sessionToken, {
    ...saved,
    functionalComponents: secondPass as unknown as TGenericComponent[],
  });
};
