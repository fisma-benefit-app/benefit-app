import { getAllComponents } from "./printUtils";

import {
  calculateTotalPoints,
  calculateTotalPossiblePoints,
  calculateComponentsWithPoints,
  calculateBasePoints,
} from "./centralizedCalculations.ts";

import { sortSubComponents } from "./fc-service-functions.ts";

import { MLAsubComponent, Project, TGenericComponent } from "./types";

export const convertToCSV = (
  rows: Record<string, unknown>[],
  translations: Record<string, string>,
  delimiter = ";",
) => {
  if (!rows.length) return "";

  let headers = Object.keys(rows[0]).filter(
    (key) =>
      ![
        // Exclusion list for CSV export
        "id",
        "orderPosition",
        "previousFCId",
        "functionalMultiplier",
        "isMLA",
        "parentFCId",
        "isReadonly",
      ].includes(key),
  );

  if (headers.includes("description")) {
    headers = headers.filter((h) => h !== "description");
    headers.push("description");
  }

  if (headers.includes("subComponentType")) {
    headers = headers.filter((h) => h !== "subComponentType");
    headers.push("subComponentType");
  }

  if (headers.includes("subComponents")) {
    headers = headers.filter((h) => h !== "subComponents");
    headers.push("subComponents");
  }

  const encodeCell = (v: unknown) => {
    if (v == null) return "";
    let s = String(v);

    // CSV quoting preserves the field boundary. An apostrophe tells spreadsheets
    // to import formula-like values as text, including after leading whitespace
    // or control characters. JavaScript numbers can keep their numeric format.
    if (
      typeof v !== "number" &&
      /^[\s\p{Cc}\p{Cf}]*[=+\-@＝＋－＠\t\r\n]/u.test(s)
    ) {
      s = "'" + s;
    } else if (
      // Use a decimal comma so Excel does not interpret decimals as dates.
      typeof v === "number" ||
      (!isNaN(Number(v)) && v.toString().trim() !== "")
    ) {
      s = s.replace(".", ",");
    }

    s = s.replace(/"/g, '""');
    return s.includes(delimiter) || /["\r\n]/.test(s) ? `"${s}"` : s;
  };

  const headerRow = headers
    .map((h) => encodeCell(translations[h] || h))
    .join(delimiter);

  const data = rows.map((r) =>
    headers.map((h) => encodeCell(r[h])).join(delimiter),
  );

  return [headerRow, ...data].join("\r\n");
};

export const downloadCSV = (csvData: string, filename = "data.csv") => {
  const BOM = "\uFEFF";
  const csvWithBOM = BOM + csvData;

  const blob = new Blob([csvWithBOM], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

export const encodeComponentForCSV = (
  component: TGenericComponent,
  delimiter: string = ";",
  classNameTranslations: Record<string, string> = {},
  componentTypeTranslations: Record<string, string> = {},
) => {
  void delimiter;
  const formatSubcomponents = (subComponents?: MLAsubComponent[]) => {
    if (!Array.isArray(subComponents)) return "";

    return sortSubComponents(subComponents)
      .map((sc) => sc.title ?? "")
      .filter(Boolean)
      .join(", ");
  };

  // Extract subComponents so it can be appended at the very end of the object
  const componentWithMLA = component as TGenericComponent & {
    subComponentType?: string;
  };
  const { subComponentType, subComponents, ...restComponent } =
    componentWithMLA;

  return {
    ...restComponent,
    title: component.title,
    description: component.description,
    className: component.className
      ? classNameTranslations[component.className] || component.className
      : "",
    componentType: component.componentType
      ? componentTypeTranslations[component.componentType] ||
        component.componentType
      : "",
    totalPossiblePoints: calculateBasePoints(component).toFixed(2),
    subComponentType: subComponentType,
    subComponents: formatSubcomponents(subComponents),
  };
};

export const encodeSummaryRowForCSV = (
  functionalPoints?: number,
  totalPoints?: number,
) => {
  const summaryRow: Record<string, string | undefined> = {};
  summaryRow["functionalPoints"] = functionalPoints?.toFixed(2);
  summaryRow["totalPossiblePoints"] = totalPoints?.toFixed(2);

  return summaryRow;
};

const buildProjectVersionRows = (
  project: Project,
  classNameTranslations: Record<string, string>,
  componentTypeTranslations: Record<string, string>,
) => {
  const projectWithPoints = {
    ...project,
    functionalComponents: calculateComponentsWithPoints(
      project.functionalComponents,
    ),
  };

  const allComponentsForTotals = getAllComponents(project.functionalComponents);

  const functionalPoints = calculateTotalPoints(allComponentsForTotals);
  const totalPoints = calculateTotalPossiblePoints(allComponentsForTotals);

  const componentsAndProjectTotals: Record<string, unknown>[] = [];

  const subComponentsList: Record<string, unknown>[] = [];

  for (const c of projectWithPoints.functionalComponents) {
    componentsAndProjectTotals.push(
      encodeComponentForCSV(
        c,
        ";",
        classNameTranslations,
        componentTypeTranslations,
      ),
    );

    if (Array.isArray(c.subComponents)) {
      for (const sub of sortSubComponents(c.subComponents)) {
        subComponentsList.push(
          encodeComponentForCSV(
            { ...sub, parentFCId: c.id },
            ";",
            classNameTranslations,
            componentTypeTranslations,
          ),
        );
      }
    }
  }

  componentsAndProjectTotals.push(...subComponentsList);

  // Adds summary
  componentsAndProjectTotals.push(
    encodeSummaryRowForCSV(functionalPoints, totalPoints),
  );

  // The version goes first so the CSV import can rebuild every version.
  return componentsAndProjectTotals.map((row) => ({
    version: project.version,
    ...row,
  }));
};

/**
 * Downloads every version of the project in one CSV, oldest version first,
 * with a version column on each row.
 */
export const downloadProjectComponentsCsv = async (
  projectVersions: Project[],
  translations: Record<string, string>,
  classNameTranslations: Record<string, string>,
  componentTypeTranslations: Record<string, string>,
) => {
  const versions = [...projectVersions].sort((a, b) => a.version - b.version);
  const latest = versions[versions.length - 1];
  if (!latest) return;

  const rows = versions.flatMap((project) =>
    buildProjectVersionRows(
      project,
      classNameTranslations,
      componentTypeTranslations,
    ),
  );

  const csvData = convertToCSV(rows, translations, ";");
  downloadCSV(csvData, `${latest.projectName}-v${latest.version}.csv`);
};
