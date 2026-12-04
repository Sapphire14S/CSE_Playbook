
import { useEffect, useState } from "react";
import type { ApiColumn } from "../lib/api";

type EditorMode = "collection" | "column";

type Props = {
  isOpen: boolean;
  mode: EditorMode;
  onSave: (data: {
    name: string;
    type?: ApiColumn["type"];
    options?: string[];
  }) => Promise<void>;
  onClose: () => void;
};

const columnTypes: ApiColumn["type"][] = [
  "text",
  "url",
  "number",
  "date",
  "select",
  "checkbox",
];

export default function WorkspaceItemEditor({
  isOpen,
  mode,
  onSave,
  onClose,
}: Props) {
  const [name, setName] = useState("");
  const [type, setType] = useState<ApiColumn["type"]>("text");
  const [optionsText, setOptionsText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return;

    setName("");
    setType("text");
    setOptionsText("");
    setError("");
  }, [isOpen, mode]);

  if (!isOpen) return null;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    const trimmedName = name.trim();

    if (!trimmedName) {
      setError(mode === "collection"
        ? "Collection name is required."
        : "Column name is required.");
      return;
    }

    if (trimmedName.length > (mode === "collection" ? 80 : 60)) {
      setError(
        mode === "collection"
          ? "Collection name cannot exceed 80 characters."
          : "Column name cannot exceed 60 characters."
      );
      return;
    }

    let options: string[] | undefined;

    if (mode === "column" && type === "select") {
      options = [...new Set(
        optionsText.split(",").map((item) => item.trim()).filter(Boolean)
      )];

      if (
        options.length === 0 ||
        options.length > 50 ||
        options.some((item) => item.length > 100)
      ) {
        setError("Provide between 1 and 50 options, each up to 100 characters.");
        return;
      }
    }

    setSaving(true);

    try {
      await onSave(
        mode === "collection"
          ? { name: trimmedName }
          : { name: trimmedName, type, options }
      );
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : mode === "collection"
            ? "Could not create collection."
            : "Could not create column."
      );
    } finally {
      setSaving(false);
    }
  }

  const isCollection = mode === "collection";

  return (
    <div
      className="editor-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget && !saving) onClose();
      }}
    >
      <section
        className="bookmark-editor"
        role="dialog"
        aria-modal="true"
        aria-labelledby="workspace-editor-title"
      >
        <header className="editor-titlebar">
          <h2 id="workspace-editor-title">
            {isCollection ? "NEW COLLECTION" : "NEW CUSTOM COLUMN"}
          </h2>

          <button
            type="button"
            onClick={onClose}
            disabled={saving}
            aria-label="Close editor"
          >
            ×
          </button>
        </header>

        <form onSubmit={handleSubmit}>
          <label>
            {isCollection ? "COLLECTION NAME" : "COLUMN NAME"}
            <input
              value={name}
              onChange={(event) => setName(event.target.value)}
              placeholder={
                isCollection
                  ? "e.g. Competitive Programming"
                  : "e.g. Difficulty"
              }
              maxLength={isCollection ? 80 : 60}
              required
              autoFocus
            />
          </label>

          {!isCollection && (
            <>
              <label>
                COLUMN TYPE
                <select
                  value={type}
                  onChange={(event) =>
                    setType(event.target.value as ApiColumn["type"])
                  }
                >
                  {columnTypes.map((columnType) => (
                    <option key={columnType} value={columnType}>
                      {columnType.toUpperCase()}
                    </option>
                  ))}
                </select>
              </label>

              {type === "select" && (
                <label>
                  OPTIONS
                  <input
                    value={optionsText}
                    onChange={(event) => setOptionsText(event.target.value)}
                    placeholder="Easy, Medium, Hard"
                  />
                  <small>Separate options using commas.</small>
                </label>
              )}
            </>
          )}

          {error && (
            <p className="editor-error" role="alert">
              {error}
            </p>
          )}

          <footer className="editor-actions">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
            >
              CANCEL
            </button>

            <button type="submit" disabled={saving}>
              {saving
                ? "SAVING..."
                : isCollection
                  ? "ADD COLLECTION"
                  : "ADD COLUMN"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
