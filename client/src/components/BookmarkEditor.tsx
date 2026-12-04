
import { useEffect, useState } from "react";
import type { ApiBookmark, ApiCategory, ApiColumn } from "../lib/api";

type Props = {
  bookmark: ApiBookmark | null;
  categories: ApiCategory[];
  columns: ApiColumn[];
  onSave: (id: string, data: {
    title: string;
    url: string;
    description: string;
    categoryId: string | null;
    customFields: Record<string, string | number | boolean | null>;
  }) => Promise<void>;
  onClose: () => void;
};

export default function BookmarkEditor({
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
    if (!bookmark) return;

    setTitle(bookmark.title);
    setUrl(bookmark.url);
    setDescription(bookmark.description ?? "");
    setCategoryId(bookmark.categoryId ?? "");
    setCustomFields(bookmark.customFields ?? {});
    setError("");
  }, [bookmark]);

  if (!bookmark) return null;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (!bookmark) return;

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
      await onSave(bookmark._id, {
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

  function setField(key: string, value: string | number | boolean | null) {
    setCustomFields((previous) => ({ ...previous, [key]: value }));
  }

  return (
    <div className="editor-backdrop" onMouseDown={(event) => {
      if (event.target === event.currentTarget) onClose();
    }}>
      <section
        className="bookmark-editor"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bookmark-editor-title"
      >
        <header className="editor-titlebar">
          <h2 id="bookmark-editor-title">RESOURCE PROPERTIES</h2>
          <button type="button" onClick={onClose} aria-label="Close editor">
            ×
          </button>
        </header>

        <form onSubmit={handleSubmit}>
          <label>
            RESOURCE NAME
            <input value={title} onChange={(e) => setTitle(e.target.value)} required />
          </label>

          <label>
            URL
            <input value={url} onChange={(e) => setUrl(e.target.value)} required />
          </label>

          <label>
            CATEGORY
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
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
              rows={3}
            />
          </label>

          {columns.map((column) => {
            const value = customFields[column.key];

            return (
              <label key={column._id}>
                {column.name.toUpperCase()}

                {column.type === "checkbox" ? (
                  <input
                    type="checkbox"
                    checked={Boolean(value)}
                    onChange={(e) => setField(column.key, e.target.checked)}
                  />
                ) : column.type === "select" ? (
                  <select
                    value={value == null ? "" : String(value)}
                    onChange={(e) => setField(column.key, e.target.value || null)}
                  >
                    <option value="">— None —</option>
                    {(column.options ?? []).map((option) => (
                      <option key={option} value={option}>{option}</option>
                    ))}
                  </select>
                ) : column.type === "number" ? (
                  <input
                    type="number"
                    value={value == null ? "" : String(value)}
                    onChange={(e) => setField(
                      column.key,
                      e.target.value === "" ? null : Number(e.target.value)
                    )}
                  />
                ) : column.type === "date" ? (
                  <input
                    type="date"
                    value={value == null ? "" : String(value)}
                    onChange={(e) => setField(column.key, e.target.value || null)}
                  />
                ) : (
                  <input
                    type={column.type === "url" ? "url" : "text"}
                    value={value == null ? "" : String(value)}
                    onChange={(e) => setField(column.key, e.target.value || null)}
                  />
                )}
              </label>
            );
          })}

          {error && <p className="editor-error">{error}</p>}

          <footer className="editor-actions">
            <button type="button" onClick={onClose}>CANCEL</button>
            <button type="submit" disabled={saving}>
              {saving ? "SAVING..." : "SAVE RESOURCE"}
            </button>
          </footer>
        </form>
      </section>
    </div>
  );
}
