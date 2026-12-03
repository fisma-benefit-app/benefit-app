import { useState } from "react";
import useLanguage from "../hooks/useLanguage";
import useTranslations from "../hooks/useTranslations";
import {
  calculateExternalInterfaceDetails,
  calculateMLALayerDetails,
  calculateMLAMessageCounts,
  getComponentLayer,
} from "../lib/centralizedCalculations";
import type { MLAsubComponent, TGenericComponent } from "../lib/types";

const directions = {
  "UI-B": { from: "ui", to: "business", total: "uiToBusiness" },
  "B-UI": { from: "business", to: "ui", total: "businessToUi" },
  "B-D": { from: "business", to: "database", total: "businessToDatabase" },
  "D-B": { from: "database", to: "business", total: "databaseToBusiness" },
} as const;

type Node = {
  key: string;
  parent: TGenericComponent;
  component: TGenericComponent;
  layer: ReturnType<typeof getComponentLayer>;
  message?: MLAsubComponent;
};

export default function ProjectArchitectureView({
  components,
}: {
  components: TGenericComponent[];
}) {
  const { language } = useLanguage();
  const t = useTranslations();
  const labels = t.componentViews;
  const report = t.functionalPointSummary;
  const [query, setQuery] = useState("");
  const [selectedKey, setSelectedKey] = useState<string>();
  const layers = {
    ui: report.uiLayer,
    business: report.businessLayer,
    database: report.dataLayer,
    external: labels.external,
  };
  const layerDetails = calculateMLALayerDetails(components);
  const messages = calculateMLAMessageCounts(components);
  const external = calculateExternalInterfaceDetails(components);
  const count = new Intl.NumberFormat(language);
  const points = new Intl.NumberFormat(language, {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const nodes = components.flatMap((parent): Node[] => [
    {
      key: String(parent.id),
      parent,
      component: parent,
      layer: getComponentLayer(parent),
    },
    ...(parent.subComponents ?? []).flatMap((message, index): Node[] => {
      const direction = directions[message.subComponentType];
      return direction
        ? [
            {
              key: `${parent.id}:${message.subComponentType}:${index}`,
              parent,
              component: message,
              message,
              layer: direction.from,
            },
          ]
        : [];
    }),
  ]);
  const name = (component: TGenericComponent) =>
    component.title?.trim() || labels.untitled;
  const selected = nodes.find(({ key }) => key === selectedKey);
  const search = query.trim().toLocaleLowerCase(language);
  const visible = nodes.filter(({ component, parent }) =>
    [name(component), name(parent)].some((value) =>
      value.toLocaleLowerCase(language).includes(search),
    ),
  );
  const connections = selected
    ? (selected.message
        ? [selected.message]
        : (selected.parent.subComponents ?? [])
      ).flatMap(({ subComponentType }) =>
        directions[subComponentType] ? [directions[subComponentType]] : [],
      )
    : [];
  const incoming = connections.filter(({ to }) => to === selected?.layer);
  const outgoing = connections.filter(({ from }) => from === selected?.layer);
  const related = connections.filter(
    ({ from, to }) => from !== selected?.layer && to !== selected?.layer,
  );
  const externalIn =
    !selected?.message &&
    selected?.component.className ===
      "Interface service from other applications";
  const externalOut =
    !selected?.message &&
    selected?.component.className === "Interface service to other applications";
  const totals = [
    ...Object.values(directions).map(({ from, to, total }) => ({
      from,
      to,
      value: messages[total],
    })),
    {
      from: "business",
      to: "external",
      value: external.toOtherApplications.count,
    },
    {
      from: "external",
      to: "business",
      value: external.fromOtherApplications.count,
    },
  ] as const;

  return (
    <section aria-label={labels.architecture} className="space-y-4">
      <input
        type="search"
        aria-label={t.projectPage.searchComponentsPlaceholder}
        placeholder={t.projectPage.searchComponentsPlaceholder}
        className="w-full rounded border border-gray-400 bg-white p-2"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      <div className="grid gap-3 md:grid-cols-3">
        {(["ui", "business", "database"] as const).map((layer) => (
          <details
            key={layer}
            open
            className="min-w-0 rounded border border-gray-300 bg-white"
          >
            <summary className="cursor-pointer bg-gray-100 px-3 py-3">
              <span className="font-semibold">{layers[layer]}</span>
              <span className="mt-1 block text-sm text-gray-600">
                {count.format(layerDetails[layer].count)}{" "}
                {t.projectPage.componentsLabel}
                {" · "}
                {points.format(layerDetails[layer].points)}{" "}
                {report.functionalPointText}
              </span>
            </summary>
            <ul className="max-h-80 divide-y divide-gray-200 overflow-auto">
              {visible
                .filter((node) => node.layer === layer)
                .map(({ key, component, message }) => (
                  <li key={key}>
                    <button
                      type="button"
                      aria-pressed={key === selectedKey}
                      className="w-full break-words p-3 text-left text-sm hover:bg-gray-100 aria-pressed:bg-sky-100"
                      onClick={() => setSelectedKey(key)}
                    >
                      <span className="block font-medium">
                        {name(component)}
                      </span>
                      <span className="text-gray-600">
                        {message
                          ? `${layers[directions[message.subComponentType].from]} → ${layers[directions[message.subComponentType].to]}`
                          : t.functionalClassComponent.classNameOptions[
                              component.className
                            ] || component.className}
                      </span>
                    </button>
                  </li>
                ))}
            </ul>
          </details>
        ))}
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        <div className="rounded border border-gray-300 bg-white p-4">
          <h3 className="mb-2 font-semibold">{labels.connections}</h3>
          <dl className="divide-y divide-gray-100 text-sm">
            {totals.map(({ from, to, value }) => (
              <div
                key={`${from}-${to}`}
                className="flex justify-between gap-2 py-1"
              >
                <dt>
                  {layers[from]} → {layers[to]}
                </dt>
                <dd>{count.format(value)}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div
          className="rounded border border-gray-300 bg-white p-4"
          aria-live="polite"
        >
          <h3 className="mb-2 break-words font-semibold">
            {selected ? name(selected.component) : labels.selectComponent}
          </h3>
          <p className="text-sm text-gray-600">{labels.layerEndpoints}</p>
          {selected && (
            <dl className="mt-3 space-y-2 text-sm">
              <div>
                <dt className="font-medium">{labels.incoming}</dt>
                <dd>
                  {[
                    ...incoming.map(({ from }) => layers[from]),
                    ...(externalIn ? [layers.external] : []),
                  ].join(", ") || "—"}
                </dd>
              </div>
              <div>
                <dt className="font-medium">{labels.outgoing}</dt>
                <dd>
                  {[
                    ...outgoing.map(({ to }) => layers[to]),
                    ...(externalOut ? [layers.external] : []),
                  ].join(", ") || "—"}
                </dd>
              </div>
              {related.length > 0 && (
                <div>
                  <dt className="font-medium">{labels.relatedMessages}</dt>
                  <dd>
                    {related
                      .map(({ from, to }) => `${layers[from]} → ${layers[to]}`)
                      .join(", ")}
                  </dd>
                </div>
              )}
            </dl>
          )}
        </div>
      </div>
    </section>
  );
}
