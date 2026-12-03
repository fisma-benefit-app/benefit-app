import { type FormEvent, useState } from "react";
import useLanguage from "../hooks/useLanguage";
import useTranslations from "../hooks/useTranslations";
import { getComponentLayer } from "../lib/centralizedCalculations";
import type { TGenericComponent } from "../lib/types";

const regions = ["header", "navigation", "main", "sidebar", "footer"] as const;
type Region = (typeof regions)[number];
type Slot = {
  id: string;
  page: string;
  region: Region;
  name: string;
  componentId: number | null;
};

// Matches the Housing Benefit Portal fixture in database-seed-dev.sql.
const demoFamily = "705bc8f9-187c-43eb-ab05-e70ecd497f90";
const demoAreas = [
  ["Application details", "header", "Portal navigation", "Portal navigation"],
  ["Application details", "main", "Applicant summary", "Applicant summary"],
  [
    "Application details",
    "main",
    "Current application stage",
    "Application status",
  ],
  ["Application details", "main", "Recent activity", null],
  [
    "Application details",
    "footer",
    "Help and privacy",
    "Help and privacy links",
  ],
  ["Supporting documents", "header", "Portal navigation", "Portal navigation"],
  ["Supporting documents", "main", "Documents on file", "Submitted documents"],
  [
    "Supporting documents",
    "main",
    "Upload proof of rent",
    "Upload proof of rent",
  ],
  ["Supporting documents", "sidebar", "Accepted file formats", null],
  [
    "Supporting documents",
    "footer",
    "Help and privacy",
    "Help and privacy links",
  ],
] as const satisfies ReadonlyArray<
  readonly [string, Region, string, string | null]
>;

function demoSlots(components: TGenericComponent[]): Slot[] {
  return demoAreas.map(([page, region, name, title], index) => ({
    id: `demo-${index}`,
    page,
    region,
    name,
    componentId: title
      ? (components.find((component) => component.title === title)?.id ?? null)
      : null,
  }));
}

function readSlots(value: string): Slot[] {
  const stored: unknown = JSON.parse(value);
  if (!Array.isArray(stored)) throw new Error("Invalid page mappings");
  return stored.filter(
    (slot): slot is Slot =>
      slot != null &&
      typeof slot.id === "string" &&
      typeof slot.page === "string" &&
      regions.includes(slot.region) &&
      typeof slot.name === "string" &&
      (slot.componentId === null || Number.isSafeInteger(slot.componentId)),
  );
}

export default function ProjectPageLayoutView({
  projectId,
  familyId,
  account,
  components,
}: {
  projectId: number;
  familyId?: string;
  account: string;
  components: TGenericComponent[];
}) {
  const { language } = useLanguage();
  const t = useTranslations().componentViews;
  const storageKey = `${import.meta.env.BASE_URL}benefit:page-layout:${encodeURIComponent(account)}:${projectId}`;
  const [layout, setLayout] = useState(() => {
    const defaults =
      import.meta.env.DEV && familyId === demoFamily
        ? demoSlots(components)
        : [];
    try {
      const saved = localStorage.getItem(storageKey);
      return {
        slots: saved === null ? defaults : readSlots(saved),
        storageError: false,
      };
    } catch {
      return { slots: defaults, storageError: true };
    }
  });
  const [selectedPage, setSelectedPage] = useState("");
  const [selectedSlotId, setSelectedSlotId] = useState<string>();
  const [query, setQuery] = useState("");
  const [onlyUnlinked, setOnlyUnlinked] = useState(false);
  const uiComponents = components.filter(
    (component) => getComponentLayer(component) === "ui",
  );
  const componentsById = new Map(
    uiComponents.map((component) => [component.id, component]),
  );
  const pages = [...new Set(layout.slots.map((slot) => slot.page))];
  const page = pages.includes(selectedPage) ? selectedPage : pages[0];
  const pageSlots = layout.slots.filter((slot) => slot.page === page);
  const currentSlot = pageSlots.find((slot) => slot.id === selectedSlotId);
  const normalizedQuery = query.trim().toLocaleLowerCase(language);
  const componentName = (id: number | null) => {
    const component = id === null ? undefined : componentsById.get(id);
    return component ? component.title?.trim() || t.untitled : "";
  };
  const matches = (slot: Slot) =>
    [slot.name, componentName(slot.componentId)].some((name) =>
      name.toLocaleLowerCase(language).includes(normalizedQuery),
    );
  const visibleSlots = pageSlots.filter(
    (slot) =>
      matches(slot) && (!onlyUnlinked || !componentName(slot.componentId)),
  );

  function saveSlots(slots: Slot[]) {
    try {
      localStorage.setItem(storageKey, JSON.stringify(slots));
      setLayout({ slots, storageError: false });
    } catch {
      setLayout({ slots, storageError: true });
    }
  }

  function addSlot(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    const pageName = String(data.get("page") ?? "").trim();
    const name = String(data.get("slot") ?? "").trim();
    const region = data.get("region") as Region;
    if (!pageName || !name || !regions.includes(region)) return;
    const slot = {
      id: crypto.randomUUID(),
      page: pageName,
      region,
      name,
      componentId: null,
    };
    saveSlots([...layout.slots, slot]);
    setSelectedPage(pageName);
    setSelectedSlotId(slot.id);
    setQuery("");
    setOnlyUnlinked(false);
    form.reset();
  }

  return (
    <section aria-label={t.pageLayout} className="space-y-4">
      <p className="text-sm text-gray-600">{t.localLayout}</p>
      {layout.storageError && (
        <p role="alert" className="text-sm text-red-700">
          {t.storageError}
        </p>
      )}
      {pages.length > 0 && (
        <div className="flex flex-wrap items-end gap-3">
          <label className="grid gap-1 text-sm">
            {t.page}
            <select
              className="max-w-full rounded border border-gray-400 bg-white p-2"
              value={page}
              onChange={(e) => setSelectedPage(e.target.value)}
            >
              {pages.map((name) => (
                <option key={name}>{name}</option>
              ))}
            </select>
          </label>
          <label className="grid min-w-40 flex-1 gap-1 text-sm">
            {t.searchLayout}
            <input
              type="search"
              className="rounded border border-gray-400 bg-white p-2"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          <label className="flex items-center gap-2 pb-2 text-sm">
            <input
              type="checkbox"
              checked={onlyUnlinked}
              onChange={(e) => setOnlyUnlinked(e.target.checked)}
            />
            {t.onlyUnlinked}
          </label>
        </div>
      )}
      <details className="rounded border border-gray-300 bg-white" open>
        <summary className="cursor-pointer px-3 py-2 font-medium">
          {t.addArea}
        </summary>
        <form
          onSubmit={addSlot}
          className="flex flex-wrap items-end gap-3 px-3 pb-3"
        >
          <label className="grid min-w-36 flex-1 gap-1 text-sm">
            {t.page}
            <input
              key={page}
              name="page"
              defaultValue={page}
              list="component-layout-pages"
              required
              maxLength={120}
              className="rounded border border-gray-400 p-2"
            />
            <datalist id="component-layout-pages">
              {pages.map((name) => (
                <option key={name} value={name} />
              ))}
            </datalist>
          </label>
          <label className="grid gap-1 text-sm">
            {t.region}
            <select
              name="region"
              defaultValue="main"
              className="rounded border border-gray-400 p-2"
            >
              {regions.map((region) => (
                <option key={region} value={region}>
                  {t[region]}
                </option>
              ))}
            </select>
          </label>
          <label className="grid min-w-36 flex-1 gap-1 text-sm">
            {t.areaName}
            <input
              name="slot"
              required
              maxLength={120}
              className="rounded border border-gray-400 p-2"
            />
          </label>
          <button
            type="submit"
            className="rounded bg-fisma-blue px-3 py-2 text-sm text-white hover:bg-fisma-dark-blue"
          >
            {t.addArea}
          </button>
        </form>
      </details>
      {pageSlots.length === 0 ? (
        <p className="rounded border border-dashed border-gray-400 p-5 text-sm text-gray-600">
          {t.emptyLayout}
        </p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="min-w-0 rounded border border-gray-300 bg-gray-50 p-4">
            <h3 className="mb-3 font-semibold">{t.pageMap}</h3>
            <div className="grid grid-cols-3 gap-2">
              {regions.map((region) => {
                const slots = pageSlots.filter(
                  (slot) => slot.region === region,
                );
                if (slots.length === 0) return null;
                const hasMain = pageSlots.some(
                  (slot) => slot.region === "main",
                );
                const hasSidebar = pageSlots.some(
                  (slot) => slot.region === "sidebar",
                );
                const width =
                  region === "main" && hasSidebar
                    ? "col-span-2"
                    : region === "sidebar" && hasMain
                      ? "col-span-1"
                      : "col-span-3";
                return (
                  <section
                    key={region}
                    className={`${width} min-w-0 space-y-2 rounded border border-gray-300 bg-white p-2`}
                  >
                    <h4 className="break-words text-sm font-semibold">
                      {t[region]}
                    </h4>
                    {slots.map((slot) => {
                      const linked = Boolean(componentName(slot.componentId));
                      return (
                        <button
                          key={slot.id}
                          type="button"
                          aria-pressed={currentSlot?.id === slot.id}
                          onClick={() => {
                            setSelectedSlotId(slot.id);
                            if (!visibleSlots.includes(slot)) {
                              setQuery("");
                              setOnlyUnlinked(false);
                            }
                          }}
                          className={`w-full break-words rounded border px-2 py-2 text-left text-sm aria-pressed:ring-2 aria-pressed:ring-fisma-blue ${linked ? "border-teal-600 bg-teal-50" : "border-dashed border-amber-700 bg-amber-50"}`}
                        >
                          <span className="block font-medium">{slot.name}</span>
                          <span className="block text-xs">
                            {linked ? t.linked : t.unlinked}
                          </span>
                        </button>
                      );
                    })}
                  </section>
                );
              })}
            </div>
          </div>
          <div className="min-w-0 rounded border border-gray-300 bg-white p-4">
            <h3 className="mb-3 font-semibold">{t.componentsByArea}</h3>
            {visibleSlots.length === 0 && (
              <p className="text-sm text-gray-600">{t.noResults}</p>
            )}
            <div className="space-y-2">
              {regions.map((region) => {
                const slots = visibleSlots.filter(
                  (slot) => slot.region === region,
                );
                if (!slots.length) return null;
                const all = pageSlots.filter((slot) => slot.region === region);
                const linked = all.filter((slot) =>
                  componentName(slot.componentId),
                ).length;
                return (
                  <details
                    key={region}
                    open
                    className="rounded border border-gray-300"
                  >
                    <summary className="cursor-pointer rounded bg-gray-100 p-2 text-sm font-semibold">
                      {t[region]}{" "}
                      <span className="ml-1 font-normal text-gray-600">
                        ({linked}/{all.length}{" "}
                        {t.linked.toLocaleLowerCase(language)})
                      </span>
                    </summary>
                    <ul className="divide-y divide-gray-200">
                      {slots.map((slot) => (
                        <li key={slot.id}>
                          <button
                            type="button"
                            aria-pressed={currentSlot?.id === slot.id}
                            onClick={() => setSelectedSlotId(slot.id)}
                            className="grid w-full gap-1 break-words p-2 text-left text-sm hover:bg-gray-100 aria-pressed:bg-sky-100"
                          >
                            <span className="font-medium">{slot.name}</span>
                            <span className="text-gray-600">
                              {componentName(slot.componentId) || t.unlinked}
                            </span>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </details>
                );
              })}
            </div>
            {currentSlot && (
              <div className="mt-4 space-y-2 border-t border-gray-300 pt-3">
                <h4 className="break-words text-sm font-semibold">
                  {currentSlot.name}
                </h4>
                <label className="grid gap-1 text-sm">
                  {t.linkedComponent}
                  <select
                    value={
                      componentName(currentSlot.componentId)
                        ? (currentSlot.componentId ?? "")
                        : ""
                    }
                    onChange={(e) => {
                      const id =
                        e.target.value === "" ? null : Number(e.target.value);
                      saveSlots(
                        layout.slots.map((slot) =>
                          slot.id === currentSlot.id
                            ? { ...slot, componentId: id }
                            : slot,
                        ),
                      );
                    }}
                    className="min-w-0 rounded border border-gray-400 p-2"
                  >
                    <option value="">{t.unlinked}</option>
                    {uiComponents.map(({ id }) => (
                      <option key={id} value={id}>
                        {componentName(id)}
                      </option>
                    ))}
                  </select>
                </label>
                <button
                  type="button"
                  className="text-sm text-red-700 underline"
                  onClick={() => {
                    saveSlots(
                      layout.slots.filter((slot) => slot.id !== currentSlot.id),
                    );
                    setSelectedSlotId(undefined);
                  }}
                >
                  {t.removeArea}
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
