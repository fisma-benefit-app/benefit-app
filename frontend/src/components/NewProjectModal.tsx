import useAppUser from "../hooks/useAppUser";
import { useState, FormEvent, useRef, useEffect, ChangeEvent } from "react";
import {
  ProjectNameTakenError,
  createProject,
  createNewProjectVersion,
  fetchAllProjects,
  fetchProject,
} from "../api/project.ts";
import { useNavigate } from "react-router";
import useTranslations from "../hooks/useTranslations.ts";
import useProjects from "../hooks/useProjects.tsx";
import DotLoadingSpinner from "./DotLoadingSpinner.tsx";
import { parseCsvFile } from "../lib/csvImportUtils.ts";
import {
  buildImportedParents,
  groupRowsByVersion,
  saveImportedComponents,
} from "../lib/csvProjectImport.ts";

interface NewProjectFormProps {
  open: boolean;
  setOpen: (open: boolean) => void;
}

type ModalView = "selection" | "create" | "import";

export default function NewProjectModal({
  open,
  setOpen,
}: NewProjectFormProps) {
  const navigate = useNavigate();
  const { sessionToken, logout } = useAppUser();
  const { setProjects } = useProjects();
  const [view, setView] = useState<ModalView>("selection");
  const [name, setName] = useState<string>("");
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(false);

  const inputRef = useRef<HTMLInputElement>(null);
  const translation = useTranslations().newProjectModal as Record<
    string,
    string
  >;

  useEffect(() => {
    if (open) {
      setView("selection");
      setName("");
      setSelectedFile(null);
      setError(null);
    }
  }, [open]);

  useEffect(() => {
    if (view === "create" && open) {
      inputRef.current?.focus();
    }
  }, [view, open]);

  const handleSubmitError = async (err: unknown, fallback: string) => {
    if (err instanceof ProjectNameTakenError) {
      setError(translation.nameTakenError);
      inputRef.current?.focus();
      return;
    }
    if (err instanceof Error && err.message === "Unauthorized!") {
      await logout();
    }
    setError(err instanceof Error ? err.message : fallback);
  };

  const handleCreate = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError(translation.noNameError);
      inputRef.current?.focus();
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const idOfNewProject = await createProject(sessionToken, name);
      await fetchAllProjects(sessionToken).then(setProjects);
      navigate(`project/${idOfNewProject}`);
      handleClose();
    } catch (err) {
      await handleSubmitError(err, "Unexpected error.");
    } finally {
      setLoading(false);
    }
  };

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const file = e.target.files[0];
      if (!file.name.endsWith(".csv")) {
        setError(translation.invalidFileFormat || "Please select a .csv file");
        e.target.value = ""; // Reset input
        return;
      }
      setError(null);
      setSelectedFile(file);
      // Suggest project's name from the file's name
      const suggestedName = file.name
        .replace(/\.csv$/i, "")
        .replace(/-v\d+$/i, "");
      setName(suggestedName);
    }
  };

  const handleImport = async (e: FormEvent) => {
    e.preventDefault();

    if (!selectedFile) {
      setError(translation.noFileSelected || "Please choose a CSV file.");
      return;
    }

    if (!name.trim()) {
      setError(translation.noNameError);
      inputRef.current?.focus();
      return;
    }

    setError(null);
    setLoading(true);

    try {
      const csvData = await parseCsvFile(selectedFile);

      if (csvData.length === 0) {
        throw new Error(
          translation.emptyCsvFile || "CSV file is empty or invalid.",
        );
      }

      // Create the project (version 1), then every later version as an
      // archived copy of the previous one, so all versions of the exported
      // project are kept.
      const versions = groupRowsByVersion(csvData);
      let projectId = Number(await createProject(sessionToken, name));

      for (const [index, versionRows] of versions.entries()) {
        if (index > 0) {
          const previousVersion = await fetchProject(sessionToken, projectId);
          projectId = Number(
            await createNewProjectVersion(sessionToken, previousVersion),
          );
        }
        await saveImportedComponents(
          sessionToken,
          projectId,
          buildImportedParents(versionRows),
        );
      }

      // Refresh project list and open the latest version
      await fetchAllProjects(sessionToken).then(setProjects);
      navigate(`project/${projectId}`);
      handleClose();
    } catch (err) {
      await handleSubmitError(err, "Error importing CSV.");
    } finally {
      setLoading(false);
    }
  };

  const handleClose = () => {
    setOpen(false);
    setName("");
    setSelectedFile(null);
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 flex items-center justify-center backdrop-blur-[4px] z-999">
      <div className="bg-fisma-blue p-4 shadow-2xl lg w-96">
        <h2 className="text-white text-2xl font-bold text-center bg-fisma-dark-blue mb-4 -mx-4 -mt-4 px-4 py-2">
          {view === "selection" && translation.header}
          {view === "create" && translation.createNew}
          {view === "import" && translation.importCsv}
        </h2>

        <div className="min-h-8 mb-4 flex items-center justify-center">
          {loading ? (
            <DotLoadingSpinner />
          ) : (
            error && (
              <p
                role="alert"
                className="text-sm text-fisma-red text-center bg-red-100 border border-fisma-red p-1"
              >
                {error}
              </p>
            )
          )}
        </div>
        {view === "selection" && (
          <div className="flex flex-col gap-4">
            <button
              onClick={() => setView("create")}
              className="w-full text-white bg-fisma-dark-blue hover:brightness-70 p-3 font-semibold"
            >
              {translation.createNew}
            </button>

            <div className="flex items-center justify-center space-x-2">
              <hr className="w-1/3 border-gray-400" />
              <span className="text-gray-600 text-sm font-bold">
                {translation.or}
              </span>
              <hr className="w-1/3 border-gray-400" />
            </div>

            <button
              onClick={() => setView("import")}
              className="w-full text-white bg-green-700 hover:brightness-70 p-3 font-semibold"
            >
              {translation.importCsv}
            </button>

            <button
              onClick={handleClose}
              className="w-full mt-2 text-fisma-dark-blue bg-gray-200 hover:bg-gray-300 p-2"
            >
              {translation.cancel}
            </button>
          </div>
        )}

        {view === "create" && (
          <form onSubmit={handleCreate} className="flex flex-col gap-4">
            <input
              ref={inputRef}
              type="text"
              maxLength={60}
              placeholder={translation.placeholderText}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setError(null);
              }}
              required
              className="w-full p-2 border-2 border-fisma-dark-blue bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white!"
            />
            <div className="flex justify-evenly items-center">
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setView("selection");
                  setError(null);
                }}
                className="w-30 text-white bg-fisma-dark-blue hover:brightness-70 p-2"
              >
                {translation.back}
              </button>
              <button
                type="submit"
                disabled={loading}
                className="w-30 text-white bg-fisma-dark-blue hover:brightness-70 p-2"
              >
                {translation.createNew}
              </button>
            </div>
          </form>
        )}

        {view === "import" && (
          <form onSubmit={handleImport} className="flex flex-col gap-4">
            <div className="flex flex-col gap-2 p-4 border-2 border-dashed border-fisma-dark-blue bg-white">
              <label className="text-sm font-bold text-fisma-dark-blue">
                {translation.chooseCsvFile}
              </label>
              <input
                type="file"
                accept=".csv"
                onChange={handleFileChange}
                className="text-sm"
                required
              />
            </div>

            {/* Input name of project */}
            {selectedFile && (
              <div className="flex flex-col gap-1">
                <label className="text-sm font-bold text-fisma-dark-blue">
                  {translation.projectName}
                </label>
                <input
                  ref={inputRef}
                  type="text"
                  maxLength={60}
                  placeholder={translation.placeholderText}
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    setError(null);
                  }}
                  required
                  className="w-full p-2 border-2 border-fisma-dark-blue bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white!"
                />
              </div>
            )}

            <div className="flex justify-between items-center gap-2 mt-2">
              <button
                type="button"
                disabled={loading}
                onClick={() => {
                  setView("selection");
                  setError(null);
                }}
                className="w-1/2 text-white bg-gray-500 hover:brightness-70 p-2"
              >
                {translation.back}
              </button>
              <button
                type="submit"
                disabled={loading || !selectedFile}
                className={`w-1/2 text-white p-2 ${!selectedFile ? "bg-gray-400 cursor-not-allowed" : "bg-green-700 hover:brightness-70"}`}
              >
                {translation.import}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
