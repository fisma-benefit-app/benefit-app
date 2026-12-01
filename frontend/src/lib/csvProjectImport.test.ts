import { describe, expect, it } from "vitest";
import { buildImportedParents, groupRowsByVersion } from "./csvProjectImport";

const row = (fields: Record<string, string>) => ({
  Title: "",
  ...fields,
});

describe("groupRowsByVersion", () => {
  it("splits rows into versions, oldest first", () => {
    const rows = [
      row({ Version: "2", Title: "B" }),
      row({ Version: "1", Title: "A" }),
      row({ Version: "2", Title: "C" }),
    ];

    expect(groupRowsByVersion(rows)).toEqual([[rows[1]], [rows[0], rows[2]]]);
  });

  it("reads the Finnish version header", () => {
    const rows = [row({ Versio: "1", Title: "A" }), row({ Versio: "3" })];

    expect(groupRowsByVersion(rows)).toEqual([[rows[0]], [rows[1]]]);
  });

  it("imports a CSV without a version column as one version", () => {
    const rows = [row({ Title: "A" }), row({ Title: "B" })];

    expect(groupRowsByVersion(rows)).toEqual([rows]);
  });
});

describe("buildImportedParents", () => {
  it("skips the summary row and attaches MLA subcomponents to their parent", () => {
    const parents = buildImportedParents([
      row({
        Title: "Parent",
        "Data Elements": "3",
        "Degree Of Completion": "0,5",
        subComponents: "Sub",
      }),
      row({ Title: "Plain" }),
      row({ Title: "Sub", subComponentType: "B-UI" }),
      row({ "Function Points": "1,23" }),
    ]);

    expect(parents.map((p) => p.title)).toEqual(["Parent", "Plain"]);
    expect(parents[0]).toMatchObject({
      dataElements: 3,
      degreeOfCompletion: 0.5,
      isMLA: true,
    });
    expect(parents[0].subComponents).toMatchObject([
      { title: "Sub", subComponentType: "B-UI", isReadonly: true },
    ]);
    expect(parents[1]).toMatchObject({ isMLA: false, subComponents: [] });
  });
});
