import { describe, expect, it } from "vitest";
import { calculateGrandTotalPossiblePoints } from "./centralizedCalculations.ts";
import {
  buildQuickCalculationComponents,
  calculateQuickCalculationSize,
  countGeneratedComponents,
  defaultQuickCalculationAverages,
  MAX_GENERATED_COMPONENTS,
  type QuickCalculationAverages,
  type QuickCalculationArchitecture,
  type QuickCalculationCounts,
} from "./quickCalculation.ts";

const counts = {
  query: 1,
  input: 2,
  output: 3,
  interfaceTo: 4,
  interfaceFrom: 5,
  entity: 6,
  rule: 7,
};

const titles = {
  query: "Query",
  input: "Input",
  output: "Output",
  interfaceTo: "Send",
  interfaceFrom: "Receive",
  entity: "Entity",
  rule: "Rule",
};

const noCounts: QuickCalculationCounts = {
  query: 0,
  input: 0,
  output: 0,
  interfaceTo: 0,
  interfaceFrom: 0,
  entity: 0,
  rule: 0,
};

const customCounts: QuickCalculationCounts = {
  query: 2,
  input: 1,
  output: 2,
  interfaceTo: 3,
  interfaceFrom: 2,
  entity: 2,
  rule: 1,
};

const customAverages: QuickCalculationAverages = {
  ...defaultQuickCalculationAverages,
  query: {
    ...defaultQuickCalculationAverages.query,
    dataElements: 17,
    readingReferences: 3,
  },
  input: {
    ...defaultQuickCalculationAverages.input,
    componentType: "3-functional",
    dataElements: 15,
    readingReferences: 2,
    writingReferences: 4,
  },
  output: {
    ...defaultQuickCalculationAverages.output,
    dataElements: 21,
    readingReferences: 4,
  },
  interfaceTo: {
    ...defaultQuickCalculationAverages.interfaceTo,
    dataElements: 19,
    readingReferences: 3,
  },
  interfaceFrom: {
    ...defaultQuickCalculationAverages.interfaceFrom,
    dataElements: 14,
    readingReferences: 2,
    writingReferences: 3,
  },
  entity: {
    ...defaultQuickCalculationAverages.entity,
    dataElements: 18,
  },
  rule: {
    ...defaultQuickCalculationAverages.rule,
    dataElements: 11,
    operations: 7,
  },
};

const projectPointParityCases: {
  name: string;
  counts: QuickCalculationCounts;
  averages: QuickCalculationAverages;
}[] = [
  {
    name: "empty counts and default averages",
    counts: noCounts,
    averages: defaultQuickCalculationAverages,
  },
  {
    name: "mixed counts and default averages",
    counts,
    averages: defaultQuickCalculationAverages,
  },
  {
    name: "custom counts and averages",
    counts: customCounts,
    averages: customAverages,
  },
];

describe("quick calculation architectures", () => {
  // Rounded results from the original FiSMA Quick Calculator for these counts.
  it.each<[QuickCalculationArchitecture, number]>([
    ["singlePlatform", 143],
    ["isolatedUi", 195],
    ["isolatedDatabase", 247],
    ["threeLayer", 299],
  ])("matches the original FiSMA estimate for %s", (architecture, expected) => {
    const size = calculateQuickCalculationSize(
      counts,
      defaultQuickCalculationAverages,
      architecture,
    );

    expect(Math.round(size)).toBe(expected);
  });

  it("uses edited message parameters for the selected architecture", () => {
    const averages = {
      ...defaultQuickCalculationAverages,
      interfaceTo: {
        ...defaultQuickCalculationAverages.interfaceTo,
        dataElements: 22,
      },
    };
    const estimate = (parameters: typeof averages) =>
      calculateQuickCalculationSize(counts, parameters, "isolatedUi");

    // Seven extra data elements add one point to each sending message.
    // There are four external messages and two per query or input screen.
    expect(
      estimate(averages) - estimate(defaultQuickCalculationAverages),
    ).toBeCloseTo(10);
  });

  it("generates projects with three-layer messages", () => {
    const components = buildQuickCalculationComponents(
      counts,
      defaultQuickCalculationAverages,
      titles,
      0,
    );

    expect(components.filter(({ isMLA }) => isMLA)).toHaveLength(9);
    expect(
      components.flatMap(({ subComponents }) => subComponents ?? []),
    ).toHaveLength(36);
    expect(Math.round(calculateGrandTotalPossiblePoints(components))).toBe(299);
  });

  it.each(projectPointParityCases)(
    "$name produces the estimated three-layer possible points",
    ({ counts: scenarioCounts, averages }) => {
      const components = buildQuickCalculationComponents(
        scenarioCounts,
        averages,
        titles,
        0,
      );

      expect(calculateGrandTotalPossiblePoints(components)).toBeCloseTo(
        calculateQuickCalculationSize(scenarioCounts, averages, "threeLayer"),
      );
    },
  );

  it.each([
    { queryCount: 199, expected: 995, atLimit: false, exceedsLimit: false },
    {
      queryCount: 200,
      expected: MAX_GENERATED_COMPONENTS,
      atLimit: true,
      exceedsLimit: false,
    },
    { queryCount: 201, expected: 1005, atLimit: false, exceedsLimit: true },
  ])(
    "counts generated subcomponents at the size limit (query count: $queryCount)",
    ({ queryCount, expected, atLimit, exceedsLimit }) => {
      const generatedCount = countGeneratedComponents(
        {
          query: queryCount,
          input: 0,
          output: 0,
          interfaceTo: 0,
          interfaceFrom: 0,
          entity: 0,
          rule: 0,
        },
        defaultQuickCalculationAverages,
      );

      expect(generatedCount).toBe(expected);
      expect(generatedCount === MAX_GENERATED_COMPONENTS).toBe(atLimit);
      expect(generatedCount > MAX_GENERATED_COMPONENTS).toBe(exceedsLimit);
    },
  );
});
