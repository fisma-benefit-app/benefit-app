import { useState } from "react";
import useTranslations from "../hooks/useTranslations.ts";

// Floating bar shown while components are selected. Fixed so it floats over
// the grid instead of pushing the cards down; right-20 keeps it clear of the
// scroll-to-top button on narrow screens.
export default function ComponentSelectionBar({
  count,
  onClear,
  onDegreeOfCompletionChange,
}: {
  count: number;
  onClear: () => void;
  onDegreeOfCompletionChange: (degreeOfCompletion: number) => void;
}) {
  const translations = useTranslations();
  const translation = translations.projectPage;
  const functionalComponentTranslation = translations.functionalClassComponent;
  const [isDegreeModalOpen, setIsDegreeModalOpen] = useState(false);
  const [degreeOfCompletion, setDegreeOfCompletion] = useState("");

  const normalizedDegree = parseFloat(degreeOfCompletion.replace(",", "."));
  const isValidDegree =
    degreeOfCompletion.trim() !== "" &&
    Number.isFinite(normalizedDegree) &&
    normalizedDegree >= 0 &&
    normalizedDegree <= 1;

  const closeDegreeModal = () => {
    setIsDegreeModalOpen(false);
    setDegreeOfCompletion("");
  };

  return (
    <>
      <div className="fixed bottom-4 left-4 right-20 sm:left-1/2 sm:right-auto sm:-translate-x-1/2 sm:w-max sm:max-w-[calc(100vw-12rem)] z-40 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-lg border-2 border-fisma-blue bg-blue-50 p-3 text-sm shadow-lg">
        <span>
          <strong>
            {count} {translation.componentsSelected}
          </strong>{" "}
          — {translation.clickGapToMove}
        </span>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="bg-fisma-blue hover:bg-fisma-dark-blue text-white py-1 px-3 cursor-pointer"
            onClick={() => setIsDegreeModalOpen(true)}
          >
            {translation.changeDegreeOfCompletion}
          </button>
          <button
            type="button"
            className="bg-fisma-blue hover:bg-fisma-dark-blue text-white py-1 px-3 cursor-pointer"
            onClick={onClear}
          >
            {translation.clearSelection}
          </button>
        </div>
      </div>

      {isDegreeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="selected-degree-modal-title"
            className="w-full max-w-md rounded-lg bg-white p-6 shadow-lg"
          >
            <h2
              id="selected-degree-modal-title"
              className="mb-4 text-xl font-bold"
            >
              {translation.setSelectedDegreeOfCompletion}
            </h2>
            <form
              onSubmit={(event) => {
                event.preventDefault();
                if (!isValidDegree) return;
                onDegreeOfCompletionChange(
                  parseFloat(normalizedDegree.toFixed(2)),
                );
                closeDegreeModal();
              }}
            >
              <label
                htmlFor="selected-degree-of-completion"
                className="mb-2 block font-medium"
              >
                {functionalComponentTranslation.degreeOfCompletionPlaceholder}
              </label>
              <input
                id="selected-degree-of-completion"
                type="number"
                min={0}
                max={1}
                step={0.01}
                required
                value={degreeOfCompletion}
                onChange={(event) => setDegreeOfCompletion(event.target.value)}
                className="mb-2 w-full rounded border border-gray-300 p-2"
              />
              <p className="mb-6 text-sm text-gray-700">
                {functionalComponentTranslation.degreeOfCompletionDescription}
              </p>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  className="rounded bg-gray-300 px-4 py-2 hover:bg-gray-400"
                  onClick={closeDegreeModal}
                >
                  {translation.cancel}
                </button>
                <button
                  type="submit"
                  className="rounded bg-fisma-blue px-4 py-2 text-white hover:bg-fisma-dark-blue disabled:cursor-not-allowed disabled:opacity-50"
                  disabled={!isValidDegree}
                >
                  {translation.applyDegreeOfCompletionToSelected}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}
