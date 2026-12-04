
import { useEffect, useState } from "react";
import type { ApiBookmark, ApiCategory, ApiColumn } from "../lib/api";

type Props = {
  isOpen: boolean;
  bookmark: ApiBookmark | null;
  categories: ApiCategory[];
  columns: ApiColumn[];
  onSave: (id: string | null, data: {
    title: string;
    url: string;
    description: string;
    categoryId: string | null;
    customFields: Record<string, string | number | boolean | null>;
  }) => Promise<void>;
  onClose: () => void;
};

export default function BookmarkEditor({
  isOpen,
  bookmark,
  categories,
  columns,
  onSave,
  onClose,
}: Props) {
  const [title, setTitle] = useState("");
  const [url, setUrl] = useState("");
  const [description, setDescription] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [customFields, setCustomFields] =
    useState<Record<string, string | number | boolean | null>>({});
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!isOpen) return;

    setTitle(bookmark?.title ?? "");
    setUrl(bookmark?.url ?? "");
    setDescription(bookmark?.description ?? "");
    setCategoryId(bookmark?.categoryId ?? "");
    setCustomFields(bookmark?.customFields ?? {});
    setError("");
  }, [isOpen, bookmark]);

  if (!isOpen) return null;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    if (!title.trim()) {
      setError("Resource name is required.");
      return;
    }

    let parsedUrl: URL;

    try {
      parsedUrl = new URL(url.trim());

      if (!["http:", "https:"].includes(parsedUrl.protocol)) {
        throw new Error("Invalid protocol");
      }
    } catch {
      setError("Enter a valid URL beginning with http:// or https://.");
      return;
    }

    setSaving(true);

    try {
      await onSave(bookmark?._id ?? null, {
        title: title.trim(),
        url: parsedUrl.toString(),
        description: description.trim(),
        categoryId: categoryId || null,
        customFields,
      });

      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save resource.");
    } finally {
      setSaving(false);
    }
  }

  function setField(
    key: string,
    value: string | number | boolean | null
  ) {
    setCustomFields((previous) => ({
      ...previous,
      [key]: value,
    }));
  }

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
        aria-labelledby="bookmark-editor-title"
      >
        <header className="editor-titlebar">
          <h2 id="bookmark-editor-title">
            {bookmark ? "EDIT RESOURCE" : "ADD NEW RESOURCE"}
          </h2>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close editor"
            disabled={saving}
          >
            ×
          </button>
        </header>

        <form onSubmit={handleSubmit}>
          <label>
            RESOURCE NAME
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Enter resource name"
              required
              maxLength={150}
            />
          </label>

          <label>
            URL
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://example.com"
              required
            />
          </label>

          <label>
            CATEGORY
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
            >
              <option value="">Uncategorised</option>
              {categories.map((category) => (
                <option key={category._id} value={category._id}>
                  {category.name}
                </option>
              ))}
            </select>
          </label>

          <label>
            DESCRIPTION
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Add a short description..."
              rows={3}
              maxLength={1000}
            />
          </label>

          {columns.length > 0 && (
            <div className="editor-custom-fields">
              <h3>CUSTOM FIELDS</h3>

              {columns.map((column) => {
                const value = customFields[column.key];

                return (
                  <label key={column._id}>
                    {column.name.toUpperCase()}

                    {column.type === "checkbox" ? (
                      <input
                        type="checkbox"
                        checked={Boolean(value)}
                        onChange={(e) =>
                          setField(column.key, e.target.checked)
                        }
                      />
                    ) : column.type === "select" ? (
                      <select
                        value={value == null ? "" : String(value)}
                        onChange={(e) =>
                          setField(column.key, e.target.value || null)
                        }
                      >
                        <option value="">— None —</option>
                        {column.options.map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                      </select>
                    ) : column.type === "number" ? (
                      <input
                        type="number"
                        value={value == null ? "" : String(value)}
                        onChange={(e) =>
                          setField(
                            column.key,
                            e.target.value === ""
                              ? null
                              : Number(e.target.value)
                          )
                        }
                      />
                    ) : column.type === "date" ? (
                      <input
                        type="date"
                        value={value == null ? "" : String(value)}
                        onChange={(e) =>
                          setField(column.key, e.target.value || null)
                        }
                      />
                    ) : (
                      <input
                        type={column.type === "url" ? "url" : "text"}
                        value={value == null ? "" : String(value)}
                        onChange={(e) =>
                          setField(column.key, e.target.value || null)
                        }
                      />
                    )}
                  </label>
                );
              })}
            </div>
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
                : bookmark
                  ? "SAVE CHANGES"
                  : "ADD BOOKMARK"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
