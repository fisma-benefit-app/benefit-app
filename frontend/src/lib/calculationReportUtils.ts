import { CommentResponse, Project, TGenericComponent } from "./types";
import {
  calculateComponentPointsWithMultiplier,
  calculateTotalPoints,
  calculateTotalPossiblePoints,
  calculateBasePoints,
  calculateMLALayerDetails,
  getGroupedComponents,
} from "./centralizedCalculations";
import { dateLocalizer, getAllComponents } from "./printUtils";
import { downloadPdfmakeDocument } from "./pdf/pdfmakeRuntime";
import {
  PDF_COLORS,
  changedCell,
  createReportDocument,
  keepTogether,
  mmToPt,
  reportTable,
  reportTableLayout,
  spanningCell,
  textCell,
  compactTableLayout,
} from "./pdf/pdfReportLayout";
import {
  CellValue,
  buildPreviousComponentsMap,
  componentPointsText,
  findPreviousSubComponent,
  isChanged,
} from "./reportComparison";
import type { Content, TableCell } from "pdfmake/interfaces";

// Landscape A4 width minus createReportDocument's default 10 mm side margins, for full-width rules
const CONTENT_WIDTH_PT = mmToPt(297) - 2 * mmToPt(10);

// The title column gets whatever the other columns leave (each also takes 8 pt of padding and a
// 0.5 pt grid line). It's a fixed width rather than "*" because pdfmake widens a "*" column to
// fit its longest word, so one very long word pushed the table off the page (#997).
const withTitleColumn = (otherWidths: number[]) => [
  CONTENT_WIDTH_PT - otherWidths.reduce((sum, width) => sum + width + 6.5, 7),
  ...otherWidths,
];

// Total columns in the main component table; the total rows' label spans all but the last two.
const COMPONENT_COLUMN_COUNT = 10;

// Fixed widths (pt) for everything but the title, which takes the remaining space. The wide
// table is why this report is landscape.
const COMPONENT_TABLE_WIDTHS = withTitleColumn([
  100, 82, 46, 52, 52, 50, 56, 58, 58,
]);

// The MLA components table has an extra "parent" column after the title, so the other columns
// are a little narrower.
const MLA_COLUMN_COUNT = COMPONENT_COLUMN_COUNT + 1;
const MLA_TABLE_WIDTHS = withTitleColumn([
  100, 86, 78, 44, 50, 50, 48, 54, 54, 54,
]);

// Columns from Data Elements onwards hold numbers and are right-aligned
const FIRST_NUMBER_COLUMN = 3;

// Sub-component classes, used to tint sub-component rows by direction
const SENT_CLASS_NAME = "Interface service to other applications";
const RECEIVED_CLASS_NAME = "Interface service from other applications";

export const generateCalculationReportPDF = async (
  project: Project,
  oldProject: Project,
  comments: CommentResponse[],
  printUtilsTranslation: Record<string, string> = {},
  classNameTranslation: Record<string, string> = {},
  componentTypeTranslation: Record<string, string> = {},
): Promise<void> => {
  const isFirstVersion = project.version === 1;

  const previousComponentsMap = buildPreviousComponentsMap(oldProject);

  // Used for points calculation, so that even subcomponent points are added up. In case this isn't needed, easy to change
  const allCurrentComponents = getAllComponents(project.functionalComponents);

  // A value that differs from the previous version is shown in bold blue.
  const comparisonCell = (
    current: CellValue,
    prev: CellValue,
    options?: Parameters<typeof textCell>[1],
  ) =>
    changedCell(
      current,
      isChanged(current, prev, isFirstVersion),
      PDF_COLORS.changedBlue,
      options,
    );

  const translateClassName = (className: string) =>
    classNameTranslation[className] || className;

  const translateComponentType = (componentType?: string | null) =>
    componentType
      ? componentTypeTranslation[componentType] || componentType
      : "";

  const filename = `${project.projectName}-v${project.version}.pdf`;

  const headingText = `${printUtilsTranslation.projectReport}: ${project.projectName}`;
  // Check language
  const isFinnish =
    printUtilsTranslation.projectReport?.toLowerCase().includes("raportti") ||
    printUtilsTranslation.projectReport?.toLowerCase().includes("projektin");

  // 1. Calculate the total FP score
  const currentTotalFP = calculateTotalPoints(allCurrentComponents);

  // 2. Text content
  const texts = isFinnish
    ? {
        subtitle: `${project.projectName}-järjestelmän toimintoluettelo ja toiminnallinen laajuus lisätiedoilla`,
        totalSize: "Kokonaislaajuus",
        reportDate: "Raportti luotu",
        method: "Laskentamenetelmä",
        methodValue: "FiSMA 1.1 toimintopisteet",
        methodStandard: "ISO/IEC 29881:2010",
        projectDetails: "Projektin tiedot",
        functionList: "Toimintoluettelo",
        summaries: "Yhteenvedot",
        mlaComponents: "MLA-alikomponentit",
        mlaComponentsNote:
          "Monikerrosarkkitehtuurin (MLA) pääkomponenteista generoidut alikomponentit. Pääkomponentit on listattu toimintoluettelossa.",
        parentComponent: "Pääkomponentti",
        totalSubcomponents: "MLA-alikomponentit yhteensä",
        completionNote:
          "Valmistumisaste on ajankohdan hetkellä olevien toiminnallisuuksien valmistumisaste, ei siis toiminnon määritysten mukaisen lopullisen valmistumisen aste.",
        changedNote: "Sinisellä värillä korostettu muuttuneet",
        rowColours: "Alikomponenttien rivivärit",
        comments: "Laskentaraportin kommentit",
      }
    : {
        subtitle: `Function list and functional size of the ${project.projectName} system with additional information`,
        totalSize: "Total size",
        reportDate: "Report created",
        method: "Calculation method",
        methodValue: "FiSMA 1.1 function points",
        methodStandard: "ISO/IEC 29881:2010",
        projectDetails: "Project details",
        functionList: "Function list",
        summaries: "Summaries",
        mlaComponents: "MLA components",
        mlaComponentsNote:
          "Subcomponents generated from the multi-layered architecture (MLA) parent components. The parent components are listed in the function list.",
        parentComponent: "Parent component",
        totalSubcomponents: "Total MLA subcomponents",
        completionNote:
          "The degree of completion reflects the status of functionalities at the current time, not the final completion according to the specifications.",
        changedNote: "Changed values are highlighted in blue",
        rowColours: "Sub-component row colours",
        comments: "Calculation report comments",
      };

  // Section title with a rule under it, same look as the overview report's section headings
  const sectionHeading = (
    text: string,
    marginTop = 14,
    startOnNewPage = false,
  ): Content => ({
    ...(startOnNewPage ? { pageBreak: "before" as const } : {}),
    stack: [
      { text, style: "h2", margin: [0, marginTop, 0, 4] },
      {
        canvas: [
          {
            type: "line",
            x1: 0,
            y1: 0,
            x2: CONTENT_WIDTH_PT,
            y2: 0,
            lineWidth: 1,
            lineColor: PDF_COLORS.heading,
          },
        ],
        margin: [0, 0, 0, 8],
      },
    ],
  });

  const titleBlock: Content = {
    stack: [
      { text: headingText, style: "h1", margin: [0, 0, 0, 2] },
      { text: texts.subtitle, fontSize: 10, color: PDF_COLORS.mutedText },
      {
        canvas: [
          {
            type: "line",
            x1: 0,
            y1: 0,
            x2: CONTENT_WIDTH_PT,
            y2: 0,
            lineWidth: 2,
            lineColor: PDF_COLORS.heading,
          },
        ],
        margin: [0, 8, 0, 12],
      },
    ],
  };

  // A shaded box with a small label above a large value, for the key figures under the title.
  // Every box has a detail line (blank if not given) so all boxes are the same height.
  const keyFigure = (
    label: string,
    value: string,
    detail = " ",
    valueColor: string = PDF_COLORS.heading,
  ): Content => ({
    table: {
      widths: ["*"],
      body: [
        [
          {
            stack: [
              { text: label, fontSize: 8, color: PDF_COLORS.mutedText },
              {
                text: value,
                fontSize: 14,
                bold: true,
                color: valueColor,
                margin: [0, 2, 0, 1],
              },
              { text: detail, fontSize: 8, color: PDF_COLORS.mutedText },
            ],
            fillColor: PDF_COLORS.subHeadingFill,
            margin: [8, 6, 8, 6],
          },
        ],
      ],
    },
    layout: "noBorders",
  });

  const keyFigures: Content = {
    columns: [
      keyFigure(texts.totalSize, `${currentTotalFP.toFixed(2)} FP`),
      keyFigure(
        printUtilsTranslation.calculationDate || "Calculation Date",
        project.calculationDate?.split("-").reverse().join(".") || "N/A",
        undefined,
        isChanged(
          project.calculationDate ?? "",
          oldProject.calculationDate ?? "",
          isFirstVersion,
        )
          ? PDF_COLORS.changedBlue
          : PDF_COLORS.heading,
      ),
      keyFigure(texts.method, texts.methodValue, texts.methodStandard),
    ],
    columnGap: 10,
  };

  const changedNote: Content = {
    text: texts.changedNote,
    color: PDF_COLORS.changedBlue,
    bold: true,
    margin: [0, 2, 0, 0],
  };

  // Explains the degree of completion and the blue highlighting, shown right above the function list
  const notes: Content = {
    stack: [{ text: texts.completionNote }, changedNote],
    fontSize: 8,
    color: PDF_COLORS.mutedText,
  };

  // Explains the MLA table and the sub-component row colours, shown right above it
  const mlaNotes: Content = {
    stack: [
      { text: texts.mlaComponentsNote },
      changedNote,
      {
        text: [
          `${texts.rowColours}:  `,
          {
            text: ` ${translateClassName(SENT_CLASS_NAME)} `,
            background: PDF_COLORS.sentFill,
            color: PDF_COLORS.text,
          },
          "   ",
          {
            text: ` ${translateClassName(RECEIVED_CLASS_NAME)} `,
            background: PDF_COLORS.receivedFill,
            color: PDF_COLORS.text,
          },
        ],
        margin: [0, 3, 0, 0],
      },
    ],
    fontSize: 8,
    color: PDF_COLORS.mutedText,
  };

  const infoRows: [string, TableCell][] = [
    [texts.reportDate, textCell(dateLocalizer(new Date().toISOString()))],
    [
      printUtilsTranslation.projectId,
      comparisonCell(project.id, oldProject.id),
    ],
    [
      printUtilsTranslation.version,
      comparisonCell(project.version, oldProject.version),
    ],
    [
      printUtilsTranslation.createdDate,
      comparisonCell(
        dateLocalizer(project.createdAt),
        dateLocalizer(oldProject.createdAt),
      ),
    ],
    [
      printUtilsTranslation.versionCreatedDate,
      comparisonCell(
        dateLocalizer(project.versionCreatedAt),
        dateLocalizer(oldProject.versionCreatedAt),
      ),
    ],
    [
      printUtilsTranslation.lastEditedDate,
      comparisonCell(
        dateLocalizer(project.updatedAt),
        dateLocalizer(oldProject.updatedAt),
      ),
    ],
  ];

  const projectInfo: Content = {
    table: {
      widths: ["auto", "auto"],
      body: infoRows.map(([label, value]) => [
        textCell(label, { bold: true, fillColor: PDF_COLORS.subHeadingFill }),
        value,
      ]),
    },
    layout: reportTableLayout,
  };

  // One table row for a component and (when it has a counterpart in the previous version) its
  // previous values. Main component titles are bold; subcomponent rows (passed with their parent)
  // get a parent column and a fill showing their direction (green "to", orange "from" other
  // applications).
  const buildComponentRow = (
    comp: TGenericComponent,
    prevComp: TGenericComponent | null,
    parent?: TGenericComponent,
  ): TableCell[] => {
    const isSubComponent = parent !== undefined;
    const subRowFill =
      comp.className === SENT_CLASS_NAME
        ? PDF_COLORS.sentFill
        : comp.className === RECEIVED_CLASS_NAME
          ? PDF_COLORS.receivedFill
          : PDF_COLORS.subRowFill;
    const fill = isSubComponent ? { fillColor: subRowFill } : undefined;
    const titleOptions = isSubComponent ? fill : { bold: true };
    const numberOptions = { ...fill, alignment: "right" as const };

    return [
      comparisonCell(comp.title, prevComp?.title ?? null, titleOptions),
      ...(parent ? [textCell(parent.title, fill)] : []),
      comparisonCell(
        translateClassName(comp.className),
        prevComp ? translateClassName(prevComp.className) : null,
        fill,
      ),
      comparisonCell(
        translateComponentType(comp.componentType),
        prevComp ? translateComponentType(prevComp.componentType) : null,
        fill,
      ),
      comparisonCell(
        comp.dataElements,
        prevComp?.dataElements ?? null,
        numberOptions,
      ),
      comparisonCell(
        comp.readingReferences,
        prevComp?.readingReferences ?? null,
        numberOptions,
      ),
      comparisonCell(
        comp.writingReferences,
        prevComp?.writingReferences ?? null,
        numberOptions,
      ),
      comparisonCell(
        comp.operations,
        prevComp?.operations ?? null,
        numberOptions,
      ),
      comparisonCell(
        comp.degreeOfCompletion,
        prevComp?.degreeOfCompletion ?? null,
        numberOptions,
      ),
      comparisonCell(
        componentPointsText(comp),
        componentPointsText(prevComp),
        numberOptions,
      ),
      comparisonCell(
        calculateBasePoints(comp).toFixed(2),
        prevComp ? calculateBasePoints(prevComp).toFixed(2) : "0.00",
        numberOptions,
      ),
    ];
  };

  // The function list holds the parent components only; their generated MLA subcomponents go in
  // their own table at the end of the report.
  const componentRows: TableCell[][] = [];
  const mlaRows: TableCell[][] = [];
  project.functionalComponents.forEach((comp) => {
    const prevComp = comp.previousFCId
      ? previousComponentsMap[comp.previousFCId]
      : null;
    componentRows.push(buildComponentRow(comp, prevComp));

    comp.subComponents?.forEach((sub) => {
      const prevSub = findPreviousSubComponent(
        sub,
        prevComp,
        previousComponentsMap,
      );
      mlaRows.push(buildComponentRow(sub, prevSub, comp));
    });
  });

  const subComponentsOf = (target: Project) =>
    target.functionalComponents.flatMap((comp) => comp.subComponents ?? []);
  const currentSubComponents = subComponentsOf(project);
  const oldSubComponents = subComponentsOf(oldProject);

  const hasSignificantDiff = (current: number, previous: number) =>
    Math.abs(current - previous) >= 0.005;

  // --- HELPER FUNCTION: Compare the change ---
  const formatTotalWithDiff = (current: number, previous: number) => {
    if (!hasSignificantDiff(current, previous)) return current.toFixed(2);

    const diff = current - previous;
    const sign = diff > 0 ? "+" : "";

    return `${current.toFixed(2)} FP (${sign}${diff.toFixed(2)} FP)`;
  };

  const totalCell = (current: number, previous: number) =>
    changedCell(
      formatTotalWithDiff(current, previous),
      !isFirstVersion && hasSignificantDiff(current, previous),
      PDF_COLORS.changedBlue,
      { bold: true, fillColor: PDF_COLORS.tableHeaderFill, alignment: "right" },
    );

  const totalRow = (
    label: string,
    columnCount: number,
    current: { actual: number; possible: number },
    previous: { actual: number; possible: number },
  ): TableCell[] => [
    ...spanningCell(label, columnCount - 2, {
      bold: true,
      fillColor: PDF_COLORS.tableHeaderFill,
    }),
    totalCell(current.actual, previous.actual),
    totalCell(current.possible, previous.possible),
  ];

  componentRows.push(
    totalRow(
      printUtilsTranslation.totalFunctionalPointsWithoutSubcomponents,
      COMPONENT_COLUMN_COUNT,
      {
        actual: calculateTotalPoints(project.functionalComponents),
        possible: calculateTotalPossiblePoints(project.functionalComponents),
      },
      {
        actual: calculateTotalPoints(oldProject.functionalComponents),
        possible: calculateTotalPossiblePoints(oldProject.functionalComponents),
      },
    ),
  );

  mlaRows.push(
    totalRow(
      texts.totalSubcomponents,
      MLA_COLUMN_COUNT,
      {
        actual: calculateTotalPoints(currentSubComponents),
        possible: calculateTotalPossiblePoints(currentSubComponents),
      },
      {
        actual: calculateTotalPoints(oldSubComponents),
        possible: calculateTotalPossiblePoints(oldSubComponents),
      },
    ),
  );

  const alignNumberColumns = (columnCount: number, firstNumberColumn: number) =>
    Array.from({ length: columnCount }, (_, i) =>
      i >= firstNumberColumn ? ("right" as const) : ("left" as const),
    );

  const componentTable = reportTable({
    headers: [
      printUtilsTranslation.title,
      printUtilsTranslation.className,
      printUtilsTranslation.componentType,
      printUtilsTranslation.dataElements,
      printUtilsTranslation.readingReferences,
      printUtilsTranslation.writingReferences,
      printUtilsTranslation.operations,
      printUtilsTranslation.degreeOfCompletion,
      printUtilsTranslation.functionalPoints,
      printUtilsTranslation.totalPossiblePoints,
    ],
    rows: componentRows,
    widths: COMPONENT_TABLE_WIDTHS,
    margin: [0, 8, 0, 0],
    headerAlignments: alignNumberColumns(
      COMPONENT_COLUMN_COUNT,
      FIRST_NUMBER_COLUMN,
    ),
    layout: compactTableLayout,
    fontSize: 9.5,
    headerFontSize: 9,
  });

  const mlaTable = reportTable({
    headers: [
      printUtilsTranslation.title,
      texts.parentComponent,
      printUtilsTranslation.className,
      printUtilsTranslation.componentType,
      printUtilsTranslation.dataElements,
      printUtilsTranslation.readingReferences,
      printUtilsTranslation.writingReferences,
      printUtilsTranslation.operations,
      printUtilsTranslation.degreeOfCompletion,
      printUtilsTranslation.functionalPoints,
      printUtilsTranslation.totalPossiblePoints,
    ],
    rows: mlaRows,
    widths: MLA_TABLE_WIDTHS,
    margin: [0, 8, 0, 0],
    headerAlignments: alignNumberColumns(
      MLA_COLUMN_COUNT,
      FIRST_NUMBER_COLUMN + 1,
    ),
    layout: compactTableLayout,
    fontSize: 9.5,
    headerFontSize: 9,
  });

  // --- HELPER FUNCTION: Summary Table ---
  const createSummaryTable = (
    title: string,
    data: string[][],
    headers: string[],
    keepOnOnePage = true,
  ): Content => ({
    unbreakable: keepOnOnePage,
    stack: [
      { text: title, style: "h3", margin: [0, 20, 0, 4] },
      reportTable({
        headers,
        // First column is the label, the other two are numbers
        rows: data.map((rowData) =>
          rowData.map((cell, index) =>
            textCell(cell, index > 0 ? { alignment: "right" } : undefined),
          ),
        ),
        widths: ["*", 110, 130],
        margin: [0, 4, 0, 0],
        headerAlignments: ["left", "right", "right"],
        fontSize: 9.5,
      }),
    ],
  });

  const summaryTables: Content[] = [];

  // --- Summary MLA ---
  const mlaLayerDetails = calculateMLALayerDetails(
    project.functionalComponents,
  );

  const uiLayerLabel = isFinnish
    ? "Käyttöliittymäkerros (UI)"
    : "User Interface Layer (UI)";
  const businessLayerLabel = isFinnish
    ? "Välikerros (Business)"
    : "Business/Middle Layer";
  const dbLayerLabel = isFinnish
    ? "Tietokantakerros (Database)"
    : "Database Layer";

  const mlaData = [
    [
      uiLayerLabel,
      mlaLayerDetails.ui.points.toFixed(2),
      mlaLayerDetails.ui.possiblePoints.toFixed(2),
    ],
    [
      businessLayerLabel,
      mlaLayerDetails.business.points.toFixed(2),
      mlaLayerDetails.business.possiblePoints.toFixed(2),
    ],
    [
      dbLayerLabel,
      mlaLayerDetails.database.points.toFixed(2),
      mlaLayerDetails.database.possiblePoints.toFixed(2),
    ],
  ];

  const mlaTableHeading = isFinnish
    ? "Monikerrosarkkitehtuurin yhteenveto (MLA Totals)"
    : "Multi-layered Architecture Summary (MLA Totals)";

  summaryTables.push(
    createSummaryTable(mlaTableHeading, mlaData, [
      isFinnish ? "Kerros" : "Layer",
      isFinnish ? "Toteutuneet FP" : "Actual FP",
      isFinnish ? "Maksimaaliset FP (100%)" : "100% FP",
    ]),
  );

  const { parentGroups } = getGroupedComponents(project.functionalComponents);
  const classOrder = parentGroups.flatMap(({ className }) =>
    className ? [className] : [],
  );
  const typeOrder = parentGroups.flatMap(({ components }) =>
    components.flatMap(({ type }) => (type ? [type] : [])),
  );

  // --- HELPER FUNCTION: Group by Class and Components ---
  const getSummaryDataByProperty = (
    components: TGenericComponent[],
    propertyKey: keyof TGenericComponent,
    translateFn: (val: string) => string,
  ) => {
    const summary = new Map<string, { actual: number; possible: number }>();

    components.forEach((comp) => {
      const rawValue = comp[propertyKey];
      if (!rawValue) return;

      const label = translateFn(String(rawValue));

      const totals = summary.get(label) ?? { actual: 0, possible: 0 };
      totals.actual += calculateComponentPointsWithMultiplier(
        comp || null,
        comp.degreeOfCompletion,
      );
      totals.possible += calculateBasePoints(comp);
      summary.set(label, totals);
    });

    const order = propertyKey === "className" ? classOrder : typeOrder;
    const labels = new Set([...order.map(translateFn), ...summary.keys()]);
    return Array.from(labels).flatMap((label) => {
      const totals = summary.get(label);
      return totals
        ? [[label, totals.actual.toFixed(2), totals.possible.toFixed(2)]]
        : [];
    });
  };

  // --- CREATE SUMMARY TABLE GROUP BY CLASS ---
  const classData = getSummaryDataByProperty(
    project.functionalComponents,
    "className",
    translateClassName,
  );

  if (classData.length > 0) {
    const classTableHeading = isFinnish
      ? "Yhteenveto toimintoluokittain (By Class)"
      : "Summary by Component Class";

    summaryTables.push(
      createSummaryTable(classTableHeading, classData, [
        isFinnish ? "Toimintoluokka" : "Class Name",
        isFinnish ? "Toteutuneet FP" : "Actual FP",
        isFinnish ? "Maksimaaliset FP (100%)" : "100% FP",
      ]),
    );
  }

  // --- CREATE SUMMARY TABLE GROUP BY TYPE ---
  const typeData = getSummaryDataByProperty(
    project.functionalComponents,
    "componentType",
    translateComponentType,
  );

  if (typeData.length > 0) {
    const typeTableHeading = isFinnish
      ? "Yhteenveto toimintotyypeittäin (By Type)"
      : "Summary by Component Type";

    summaryTables.push(
      // The type table can exceed a full page.
      createSummaryTable(
        typeTableHeading,
        typeData,
        [
          isFinnish ? "Toimintotyyppi" : "Component Type",
          isFinnish ? "Toteutuneet FP" : "Actual FP",
          isFinnish ? "Maksimaaliset FP (100%)" : "100% FP",
        ],
        false,
      ),
    );
  }

  // The "Summaries" heading is kept on the same page as the first summary table
  const [firstSummaryTable, ...otherSummaryTables] = summaryTables;

  await downloadPdfmakeDocument(
    createReportDocument({
      title: headingText,
      pageOrientation: "landscape",
      content: [
        titleBlock,
        keyFigures,
        sectionHeading(texts.functionList, 18),
        notes,
        componentTable,
        keepTogether(sectionHeading(texts.summaries, 22), firstSummaryTable),
        ...otherSummaryTables,
        // Start generated subcomponents on a new page to keep the heading with its table.
        ...(mlaRows.length > 1
          ? [sectionHeading(texts.mlaComponents, 0, true), mlaNotes, mlaTable]
          : []),
        keepTogether({ text: texts.projectDetails, style: "h3" }, projectInfo),
        // Calculation report comments get their own page at the end, only if there are any.
        ...(comments.length > 0
          ? [
              sectionHeading(texts.comments, 0, true),
              {
                ol: comments.map((comment) => ({
                  text: comment.text,
                  margin: [0, 0, 0, 6] as [number, number, number, number],
                })),
              },
            ]
          : []),
      ],
    }),
    filename,
  );
};
