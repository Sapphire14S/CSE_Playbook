
import { useCallback, useEffect, useRef, useState } from "react";
import {
  Archive,
  ArrowUpRight,
  Bookmark,
  ChevronDown,
  Code2,
  ExternalLink,
  Folder,
  Grid2X2,
  LayoutGrid,
  List,
  Moon,
  Plus,
  Search,
  Settings2,
  Sun,
  Table2,
  Terminal,
  Upload,
  Trash2,
  Columns3,
  RefreshCw,
  Pencil,
  Check,
  X,
} from "lucide-react";

import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from "@dnd-kit/core";

import {
  SortableContext,
  arrayMove,
  verticalListSortingStrategy,
  rectSortingStrategy,
} from "@dnd-kit/sortable";

import {
  SortableCategoryRow,
  SortableBookmarkCard,
  SortableBookmarkRow,
  UncategorisedDropTarget,
} from "./components/SortableItems";

import BookmarkEditor from "./components/BookmarkEditor";
import WorkspaceItemEditor from "./components/WorkspaceItemEditor";

import {
  listCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  listBookmarks,
  createBookmark,
  deleteBookmark,
  updateBookmark,
  listColumns,
  createColumn,
  updateColumn,
  deleteColumn,
  type ApiCategory,
  type ApiBookmark,
  type ApiColumn,
} from "./lib/api";

type Props = {
  onLogout: () => void;
};

const initialTheme = () => {
  try {
    return JSON.parse(
      localStorage.getItem("cse-dark-mode") || "false"
    ) as boolean;
  } catch {
    return false;
  }
};

export default function Workspace({ onLogout }: Props) {
  const [categories, setCategories] = useState<ApiCategory[]>([]);
  const [bookmarks, setBookmarks] = useState<ApiBookmark[]>([]);
  const [columns, setColumns] = useState<ApiColumn[]>([]);
  const [activeCategory, setActiveCategory] = useState("All Bookmarks");
  const [search, setSearch] = useState("");
  const [dark, setDark] = useState(initialTheme);
  const [view, setView] = useState<"grid" | "list" | "table">("table");
  const [showSettings, setShowSettings] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editingBookmark, setEditingBookmark] =
    useState<ApiBookmark | null>(null);
  const [showBookmarkEditor, setShowBookmarkEditor] = useState(false);
  const [editingCategoryId, setEditingCategoryId] = useState<string | null>(null);
  const [editingCategoryName, setEditingCategoryName] = useState("");
  const [hoveredCategoryId, setHoveredCategoryId] = useState<string | null>(null);

  const [workspaceEditorMode, setWorkspaceEditorMode] = useState<
    "collection" | "column" | null
  >(null);

  const importInputRef = useRef<HTMLInputElement>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, {
      activationConstraint: {
        distance: 6,
      },
    }),
    useSensor(KeyboardSensor)
  );

  const reload = useCallback(async () => {
    try {
      setError("");

      const [categoryResult, bookmarkResult, columnResult] =
        await Promise.all([
          listCategories(),
          listBookmarks(search),
          listColumns(),
        ]);

      setCategories(categoryResult.categories);
      setBookmarks(bookmarkResult.bookmarks);
      setColumns(columnResult.columns);
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not load workspace data."
      );
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    void reload();
  }, [reload]);

  useEffect(() => {
    localStorage.setItem("cse-dark-mode", JSON.stringify(dark));
    document.documentElement.dataset.theme = dark ? "dark" : "light";
  }, [dark]);

  const visibleBookmarks = bookmarks.filter((item) => {
    if (activeCategory === "All Bookmarks") return true;
    if (activeCategory === "Uncategorised") return !item.categoryId;
    return item.categoryId === activeCategory;
  });

  // Drag-and-drop handler
  async function handleDragEnd(event: DragEndEvent) {
    const { active, over } = event;

    if (!over || active.id === over.id) return;

    if (search.trim()) {
      setError("Clear the search before reorganising bookmarks.");
      return;
    }

    const activeType = active.data.current?.type;
    const overType = over.data.current?.type;

    try {
      setError("");

      // Reorder collections
      if (activeType === "category" && overType === "category") {
        const activeId = String(active.id).replace("category:", "");
        const overId = String(over.id).replace("category:", "");

        const oldIndex = categories.findIndex(
          (item) => item._id === activeId
        );

        const newIndex = categories.findIndex(
          (item) => item._id === overId
        );

        if (oldIndex < 0 || newIndex < 0) return;

        const reordered = arrayMove(categories, oldIndex, newIndex);

        setCategories(reordered);

        await Promise.all(
          reordered.map((category, index) =>
            updateCategory(category._id, { position: index })
          )
        );

        await reload();
        return;
      }

      // Only bookmarks can be moved to collections or other bookmarks
      if (activeType !== "bookmark") return;

      const activeId = String(active.id).replace("bookmark:", "");

      const draggedBookmark = bookmarks.find(
        (item) => item._id === activeId
      );

      if (!draggedBookmark) return;

      let destinationCategoryId: string | null;
      let targetBookmark: ApiBookmark | undefined;

      if (overType === "category") {
        destinationCategoryId = String(over.id).replace(
          "category:",
          ""
        );
      } else if (overType === "uncategorised") {
        destinationCategoryId = null;
      } else if (overType === "bookmark") {
        const overId = String(over.id).replace("bookmark:", "");

        targetBookmark = bookmarks.find(
          (item) => item._id === overId
        );

        if (!targetBookmark) return;

        destinationCategoryId = targetBookmark.categoryId;
      } else {
        return;
      }

      // Move bookmark to another collection
      if (draggedBookmark.categoryId !== destinationCategoryId) {
        const destinationBookmarks = bookmarks.filter(
          (item) => item.categoryId === destinationCategoryId
        );

        const newPosition =
          destinationBookmarks.length > 0
            ? Math.max(
                ...destinationBookmarks.map((item) => item.position)
              ) + 1
            : 0;

        await updateBookmark(draggedBookmark._id, {
          categoryId: destinationCategoryId,
          position: newPosition,
        });

        await reload();
        return;
      }

      // Reorder within the same collection
      if (!targetBookmark) return;

      const group = bookmarks
        .filter((item) => item.categoryId === destinationCategoryId)
        .sort((a, b) => a.position - b.position);

      const oldIndex = group.findIndex(
        (item) => item._id === draggedBookmark._id
      );

      const newIndex = group.findIndex(
        (item) => item._id === targetBookmark?._id
      );

      if (oldIndex < 0 || newIndex < 0) return;

      const reordered = arrayMove(group, oldIndex, newIndex);

      setBookmarks((current) => {
        const updated = new Map(
          reordered.map((item, index) => [
            item._id,
            { ...item, position: index },
          ])
        );

        return current.map(
          (item) => updated.get(item._id) ?? item
        );
      });

      await Promise.all(
        reordered.map((item, index) =>
          updateBookmark(item._id, { position: index })
        )
      );

      await reload();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Could not save the new order."
      );

      await reload();
    }
  }

  // Opens the shared bookmark modal in Add mode.
  function addBookmark() {
    setEditingBookmark(null);
    setShowBookmarkEditor(true);
  }

  // Opens the shared bookmark modal in Edit mode.
  function editBookmark(bookmark: ApiBookmark) {
    setEditingBookmark(bookmark);
    setShowBookmarkEditor(true);
  }

  // Creates a bookmark when id is null; otherwise updates an existing one.
  async function saveBookmark(
    id: string | null,
    data: {
      title: string;
      url: string;
      description: string;
      categoryId: string | null;
      customFields: Record<string, string | number | boolean | null>;
    }
  ) {
    if (id) {
      await updateBookmark(id, data);
    } else {
      await createBookmark(data);
    }

    await reload();
  }

  function closeBookmarkEditor() {
    setShowBookmarkEditor(false);
    setEditingBookmark(null);
  }

  // Opens the collection creation modal.
  function addCategory() {
    setWorkspaceEditorMode("collection");
  }

  // Opens the custom column creation modal.
  function addCustomColumn() {
    setWorkspaceEditorMode("column");
  }

  // Saves a new collection or custom column.
  async function saveWorkspaceItem(data: {
    name: string;
    type?: ApiColumn["type"];
    options?: string[];
  }) {
    if (workspaceEditorMode === "collection") {
      const result = await createCategory(data.name);

      await reload();
      setActiveCategory(result.category._id);
      return;
    }

    if (workspaceEditorMode === "column") {
      const keyBase = data.name
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_+|_+$/g, "");

      const key = /^[a-z]/.test(keyBase)
        ? keyBase.slice(0, 40)
        : `field_${keyBase}`.slice(0, 40);

      await createColumn({
        name: data.name.trim(),
        key,
        type: data.type ?? "text",
        options: data.options,
        position: columns.length,
      });

      await reload();
    }
  }

  function startRenameCategory(category: ApiCategory) {
    setEditingCategoryId(category._id);
    setEditingCategoryName(category.name);
    setError("");
  }

  function cancelRenameCategory() {
    setEditingCategoryId(null);
    setEditingCategoryName("");
  }

  async function saveCategoryName(category: ApiCategory) {
    const trimmedName = editingCategoryName.trim();

    if (!trimmedName) {
      setError("Collection name cannot be empty.");
      return;
    }

    if (trimmedName === category.name) {
      cancelRenameCategory();
      return;
    }

    try {
      setError("");
      await updateCategory(category._id, { name: trimmedName });
      cancelRenameCategory();
      await reload();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not rename collection."
      );
    }
  }

  async function removeCategory(category: ApiCategory) {
    if (
      !window.confirm(
        `Delete "${category.name}"? Its bookmarks will become uncategorised.`
      )
    ) {
      return;
    }

    try {
      await deleteCategory(category._id);

      if (activeCategory === category._id) {
        setActiveCategory("All Bookmarks");
      }

      await reload();
    } catch (err) {
      window.alert(
        err instanceof Error ? err.message : "Could not delete category."
      );
    }
  }

  async function removeBookmark(bookmark: ApiBookmark) {
    if (!window.confirm(`Delete "${bookmark.title}"?`)) return;

    try {
      await deleteBookmark(bookmark._id);
      await reload();
    } catch (err) {
      window.alert(
        err instanceof Error ? err.message : "Could not delete bookmark."
      );
    }
  }

  async function manageColumn(column: ApiColumn) {
    const name = window.prompt("Column name:", column.name);
    if (name === null) return;

    const trimmedName = name.trim();

    if (!trimmedName) {
      setError("Column name cannot be empty.");
      return;
    }

    try {
      await updateColumn(column._id, { name: trimmedName });
      await reload();
      setError("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not rename column."
      );
    }
  }

  async function removeColumn(column: ApiColumn) {
    const confirmed = window.confirm(
      `Delete the "${column.name}" column? Its values will also be removed from your bookmarks.`
    );

    if (!confirmed) return;

    try {
      await deleteColumn(column._id);
      await reload();
      setError("");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not delete column."
      );
    }
  }

  async function editCell(
    bookmark: ApiBookmark,
    field: "title" | "url" | "description",
    column?: ApiColumn
  ) {
    let value: string | number | boolean | null | undefined;

    if (column) {
      const current = bookmark.customFields?.[column.key];

      const promptValue = window.prompt(
        `${column.name}${
          column.type === "select"
            ? ` (${column.options.join(", ")})`
            : ""
        }`,
        current == null ? "" : String(current)
      );

      if (promptValue === null) return;

      const trimmed = promptValue.trim();

      if (!trimmed) {
        value = null;
      } else if (column.type === "number") {
        value = Number(trimmed);

        if (!Number.isFinite(value)) {
          window.alert("Enter a valid number.");
          return;
        }
      } else if (column.type === "checkbox") {
        if (
          !["true", "false", "yes", "no"].includes(trimmed.toLowerCase())
        ) {
          window.alert("Enter true/false or yes/no.");
          return;
        }

        value = ["true", "yes"].includes(trimmed.toLowerCase());
      } else if (column.type === "select") {
        if (!column.options.includes(trimmed)) {
          window.alert("Choose one of the configured options.");
          return;
        }

        value = trimmed;
      } else if (column.type === "url") {
        try {
          const parsed = new URL(trimmed);

          if (!["http:", "https:"].includes(parsed.protocol)) {
            throw new Error();
          }

          value = parsed.href;
        } catch {
          window.alert("Enter a valid HTTP or HTTPS URL.");
          return;
        }
      } else {
        value = trimmed;
      }

      const customFields = {
        ...(bookmark.customFields || {}),
        [column.key]: value,
      };

      try {
        await updateBookmark(bookmark._id, { customFields });
        await reload();
      } catch (err) {
        window.alert(
          err instanceof Error ? err.message : "Could not update field."
        );
      }

      return;
    }

    const currentValue =
      field === "title"
        ? bookmark.title
        : field === "url"
          ? bookmark.url
          : bookmark.description;

    const result = window.prompt(`Edit ${field}`, currentValue);
    if (result === null) return;

    const trimmed = result.trim();

    if (field === "title" && !trimmed) {
      window.alert("Title cannot be empty.");
      return;
    }

    if (field === "url") {
      try {
        const parsed = new URL(trimmed);

        if (!["http:", "https:"].includes(parsed.protocol)) {
          throw new Error();
        }

        value = parsed.href;
      } catch {
        window.alert("Enter a valid HTTP or HTTPS URL.");
        return;
      }
    } else {
      value = trimmed;
    }

    try {
      const standardUpdate =
        field === "title"
          ? { title: String(value ?? "") }
          : field === "url"
            ? { url: String(value ?? "") }
            : { description: String(value ?? "") };

      await updateBookmark(bookmark._id, standardUpdate);
      await reload();
    } catch (err) {
      window.alert(
        err instanceof Error ? err.message : "Could not update bookmark."
      );
    }
  }

  function exportData() {
    const data = {
      categories,
      bookmarks,
      columns,
      exportedAt: new Date().toISOString(),
    };

    const blob = new Blob([JSON.stringify(data, null, 2)], {
      type: "application/json",
    });

    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "cse-playbook-backup.json";
    anchor.click();
    URL.revokeObjectURL(url);
  }

  async function importData(file: File) {
    try {
      const raw = JSON.parse(await file.text());

      if (
        !raw ||
        !Array.isArray(raw.categories) ||
        !Array.isArray(raw.bookmarks) ||
        !Array.isArray(raw.columns)
      ) {
        throw new Error("Invalid CSE_PLAYBOOK backup file.");
      }

      if (
        !window.confirm(
          `Import ${raw.categories.length} categories, ${raw.columns.length} columns and ${raw.bookmarks.length} bookmarks?\n\nExisting data will be preserved. Duplicate bookmarks will be skipped.`
        )
      ) {
        return;
      }

      let categoriesAdded = 0;
      let columnsAdded = 0;
      let bookmarksAdded = 0;
      let bookmarksSkipped = 0;
      let errors = 0;

      const categoryMap = new Map<string, string>();
      const columnMap = new Map<string, string>();

      const existingCategories = await listCategories();
      const existingColumns = await listColumns();
      const existingBookmarks = await listBookmarks();

      const categoryByName = new Map(
        existingCategories.categories.map((c) => [
          c.name.toLowerCase(),
          c._id,
        ])
      );

      for (const category of raw.categories) {
        if (!category || typeof category.name !== "string") {
          errors++;
          continue;
        }

        try {
          let id = categoryByName.get(
            category.name.trim().toLowerCase()
          );

          if (!id) {
            const result = await createCategory(category.name.trim());
            id = result.category._id;

            categoryByName.set(
              category.name.trim().toLowerCase(),
              id
            );

            categoriesAdded++;
          }

          if (category._id) {
            categoryMap.set(String(category._id), id);
          }
        } catch {
          errors++;
        }
      }

      const columnByKey = new Map(
        existingColumns.columns.map((c) => [c.key, c])
      );

      for (const column of raw.columns) {
        if (
          !column ||
          typeof column.name !== "string" ||
          typeof column.key !== "string" ||
          !["text", "url", "number", "date", "select", "checkbox"].includes(
            column.type
          )
        ) {
          errors++;
          continue;
        }

        try {
          const key = column.key;
          let existing = columnByKey.get(key);

          if (!existing) {
            const result = await createColumn({
              name: column.name.trim(),
              key,
              type: column.type,
              options:
                column.type === "select" ? column.options : undefined,
              position: columnByKey.size,
            });

            existing = result.column;
            columnByKey.set(key, existing);
            columnsAdded++;
          }

          columnMap.set(key, existing.key);
        } catch {
          errors++;
        }
      }

      const existingUrls = new Set(
        existingBookmarks.bookmarks.map((b) =>
          b.url.toLowerCase().replace(/\/$/, "")
        )
      );

      for (const bookmark of raw.bookmarks) {
        if (
          !bookmark ||
          typeof bookmark.title !== "string" ||
          typeof bookmark.url !== "string"
        ) {
          errors++;
          continue;
        }

        try {
          const parsedUrl = new URL(bookmark.url);

          if (!["http:", "https:"].includes(parsedUrl.protocol)) {
            throw new Error("Invalid URL");
          }

          const normalizedUrl = parsedUrl.href
            .toLowerCase()
            .replace(/\/$/, "");

          if (existingUrls.has(normalizedUrl)) {
            bookmarksSkipped++;
            continue;
          }

          const customFields: Record<
            string,
            string | number | boolean | null
          > = {};

          if (
            bookmark.customFields &&
            typeof bookmark.customFields === "object"
          ) {
            for (const [oldKey, value] of Object.entries(
              bookmark.customFields
            )) {
              const newKey = columnMap.get(oldKey);

              if (
                newKey &&
                (typeof value === "string" ||
                  typeof value === "number" ||
                  typeof value === "boolean" ||
                  value === null)
              ) {
                customFields[newKey] = value;
              }
            }
          }

          await createBookmark({
            title: bookmark.title.trim(),
            url: parsedUrl.href,
            description:
              typeof bookmark.description === "string"
                ? bookmark.description
                : "",
            categoryId: bookmark.categoryId
              ? categoryMap.get(String(bookmark.categoryId)) || null
              : null,
            customFields,
          });

          existingUrls.add(normalizedUrl);
          bookmarksAdded++;
        } catch {
          errors++;
        }
      }

      await reload();

      window.alert(
        `Import completed!\n\nCategories added: ${categoriesAdded}\nColumns added: ${columnsAdded}\nBookmarks added: ${bookmarksAdded}\nDuplicates skipped: ${bookmarksSkipped}\nErrors/skipped records: ${errors}`
      );
    } catch (err) {
      window.alert(
        err instanceof Error ? err.message : "Could not import this file."
      );
    }
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={(event) => void handleDragEnd(event)}
    >
      <div className="app-shell">
        <header className="topbar">
          <div className="brand">
            <div className="brand-icon">
              <Terminal size={21} />
            </div>
            <div>
              <div className="brand-name">CSE_PLAYBOOK</div>
              <div className="brand-subtitle">
                PERSONAL KNOWLEDGE SYSTEM
              </div>
            </div>
          </div>

          <div className="topbar-center">
            <span className="status-dot" />
            DATABASE WORKSPACE
            <span className="version-tag">v0.2.0</span>
          </div>

          <div className="topbar-actions">
            <button
              className="icon-button"
              title="Toggle theme"
              onClick={() => setDark(!dark)}
            >
              {dark ? <Sun size={17} /> : <Moon size={17} />}
            </button>

            <button
              className="icon-button"
              title="Settings"
              onClick={() => setShowSettings(!showSettings)}
            >
              <Settings2 size={17} />
            </button>

            <div className="avatar">CP</div>
            <button className="toolbar-button" onClick={onLogout}>
              Log out
            </button>
          </div>
        </header>

        <div className="workspace">
          <aside className="sidebar">
            <div className="sidebar-label">WORKSPACE</div>

            <button
              className={`nav-item ${
                activeCategory === "All Bookmarks" ? "active" : ""
              }`}
              onClick={() => setActiveCategory("All Bookmarks")}
            >
              <LayoutGrid size={17} />
              <span>All Bookmarks</span>
              <span className="nav-count">{bookmarks.length}</span>
            </button>

            <UncategorisedDropTarget>
              <button
                className={`nav-item ${
                  activeCategory === "Uncategorised" ? "active" : ""
                }`}
                onClick={() => setActiveCategory("Uncategorised")}
              >
                <Archive size={17} />
                <span>Uncategorised</span>
                <span className="nav-count">
                  {bookmarks.filter((item) => !item.categoryId).length}
                </span>
              </button>
            </UncategorisedDropTarget>

            <div className="sidebar-heading">
              <span>COLLECTIONS</span>
              <button
                className="tiny-icon-button"
                onClick={addCategory}
                title="Add category"
              >
                <Plus size={15} />
              </button>
            </div>

            <div className="category-list">
              <SortableContext
                items={categories.map(
                  (category) => `category:${category._id}`
                )}
                strategy={verticalListSortingStrategy}
              >
                {categories.map((category) => {
                  const isRenaming = editingCategoryId === category._id;
                  const actionsVisible =
                    hoveredCategoryId === category._id || isRenaming;

                  return (
                    <SortableCategoryRow
                      key={category._id}
                      id={`category:${category._id}`}
                    >
                      <div
                        style={{ width: "100%" }}
                        onMouseEnter={() => setHoveredCategoryId(category._id)}
                        onMouseLeave={() => setHoveredCategoryId(null)}
                      >
                        {isRenaming ? (
                          <div
                            className={`nav-item ${
                              activeCategory === category._id ? "active" : ""
                            }`}
                            style={{ paddingRight: 76 }}
                          >
                            <Folder size={16} />
                            <input
                              autoFocus
                              aria-label="Collection name"
                              value={editingCategoryName}
                              onChange={(event) =>
                                setEditingCategoryName(event.target.value)
                              }
                              onKeyDown={(event) => {
                                if (event.key === "Enter") {
                                  event.preventDefault();
                                  void saveCategoryName(category);
                                } else if (event.key === "Escape") {
                                  event.preventDefault();
                                  cancelRenameCategory();
                                }
                              }}
                              onPointerDown={(event) => event.stopPropagation()}
                              style={{
                                flex: 1,
                                minWidth: 0,
                                width: "100%",
                                border: "none",
                                outline: "none",
                                background: "transparent",
                                color: "inherit",
                                font: "inherit",
                              }}
                            />
                            <span className="nav-count">
                              {
                                bookmarks.filter(
                                  (item) => item.categoryId === category._id
                                ).length
                              }
                            </span>
                          </div>
                        ) : (
                          <button
                            className={`nav-item ${
                              activeCategory === category._id ? "active" : ""
                            }`}
                            style={{ paddingRight: 76 }}
                            onClick={() => setActiveCategory(category._id)}
                          >
                            <Folder size={16} />
                            <span className="category-name">{category.name}</span>
                            <span className="nav-count">
                              {
                                bookmarks.filter(
                                  (item) => item.categoryId === category._id
                                ).length
                              }
                            </span>
                          </button>
                        )}

                        <div
                          style={{
                            position: "absolute",
                            right: 7,
                            top: "50%",
                            transform: "translateY(-50%)",
                            display: "flex",
                            alignItems: "center",
                            gap: 2,
                            opacity: actionsVisible ? 1 : 0,
                            pointerEvents: actionsVisible ? "auto" : "none",
                            transition: "opacity 120ms ease",
                            zIndex: 3,
                          }}
                        >
                          {isRenaming ? (
                            <>
                              <button
                                type="button"
                                className="tiny-icon-button"
                                title="Save collection name"
                                aria-label="Save collection name"
                                onPointerDown={(event) => event.stopPropagation()}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  void saveCategoryName(category);
                                }}
                              >
                                <Check size={14} />
                              </button>
                              <button
                                type="button"
                                className="tiny-icon-button"
                                title="Cancel rename"
                                aria-label="Cancel rename"
                                onPointerDown={(event) => event.stopPropagation()}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  cancelRenameCategory();
                                }}
                              >
                                <X size={14} />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                className="tiny-icon-button"
                                title={`Rename ${category.name}`}
                                aria-label={`Rename ${category.name}`}
                                onPointerDown={(event) => event.stopPropagation()}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  startRenameCategory(category);
                                }}
                              >
                                <Pencil size={13} />
                              </button>
                              <button
                                type="button"
                                className="tiny-icon-button"
                                title={`Delete ${category.name}`}
                                aria-label={`Delete ${category.name}`}
                                onPointerDown={(event) => event.stopPropagation()}
                                onClick={(event) => {
                                  event.stopPropagation();
                                  void removeCategory(category);
                                }}
                              >
                                <Trash2 size={13} />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    </SortableCategoryRow>
                  );
                })}
              </SortableContext>
            </div>

            <button
              className="add-category-button"
              onClick={addCategory}
            >
              <Plus size={15} /> New collection
            </button>

            <div className="sidebar-bottom">
              <div className="sidebar-label">SYSTEM INFO</div>
              <div className="system-row">
                <span>BOOKMARKS</span>
                <strong>{bookmarks.length}</strong>
              </div>
              <div className="system-row">
                <span>COLLECTIONS</span>
                <strong>{categories.length}</strong>
              </div>
              <div className="system-row">
                <span>CUSTOM FIELDS</span>
                <strong>{columns.length}</strong>
              </div>
              <div className="system-status">
                <span className="status-dot" /> DATABASE CONNECTED
              </div>
            </div>
          </aside>

          <main className="main-content">
            <div className="breadcrumb">
              <span>WORKSPACE</span>
              <span className="crumb-separator">/</span>
              <span className="breadcrumb-current">
                {activeCategory === "All Bookmarks"
                  ? "ALL BOOKMARKS"
                  : activeCategory === "Uncategorised"
                    ? "UNCATEGORISED"
                    : (
                        categories.find(
                          (item) => item._id === activeCategory
                        )?.name || "COLLECTION"
                      ).toUpperCase()}
              </span>
            </div>

            <section className="page-heading">
              <div>
                <div className="eyebrow">
                  <Code2 size={14} /> KNOWLEDGE BASE / DIRECTORY
                </div>

                <h1>
                  {activeCategory === "All Bookmarks"
                    ? "All Bookmarks"
                    : activeCategory === "Uncategorised"
                      ? "Uncategorised"
                      : categories.find(
                          (item) => item._id === activeCategory
                        )?.name || "Collection"}
                </h1>

                <p className="page-description">
                  Your personal directory for the tools, resources and
                  knowledge that power your work.
                </p>
              </div>

              <button
                className="primary-button"
                onClick={addBookmark}
              >
                <Plus size={17} /> Add bookmark
              </button>
            </section>

            <section className="stats-row">
              <div className="stat-card">
                <div className="stat-icon">
                  <Bookmark size={17} />
                </div>
                <div>
                  <div className="stat-label">TOTAL BOOKMARKS</div>
                  <div className="stat-value">{bookmarks.length}</div>
                </div>
                <span className="stat-note">DATABASE</span>
              </div>

              <div className="stat-card">
                <div className="stat-icon">
                  <Folder size={17} />
                </div>
                <div>
                  <div className="stat-label">COLLECTIONS</div>
                  <div className="stat-value">{categories.length}</div>
                </div>
                <span className="stat-note">CATEGORIES</span>
              </div>

              <div className="stat-card">
                <div className="stat-icon">
                  <Columns3 size={17} />
                </div>
                <div>
                  <div className="stat-label">CUSTOM COLUMNS</div>
                  <div className="stat-value">{columns.length}</div>
                </div>
                <span className="stat-note">CONFIGURABLE</span>
              </div>
            </section>

            <section className="directory-section">
              <div className="section-title-row">
                <div>
                  <h2>
                    <span className="heading-marker">▌</span> RESOURCE
                    DIRECTORY
                  </h2>
                  <p>Browse, search and organise your saved links.</p>
                </div>

                <div className="view-switch">
                  <button
                    className={view === "grid" ? "selected" : ""}
                    onClick={() => setView("grid")}
                    title="Grid view"
                  >
                    <Grid2X2 size={16} />
                  </button>

                  <button
                    className={view === "list" ? "selected" : ""}
                    onClick={() => setView("list")}
                    title="List view"
                  >
                    <List size={17} />
                  </button>

                  <button
                    className={view === "table" ? "selected" : ""}
                    onClick={() => setView("table")}
                    title="Spreadsheet view"
                  >
                    <Table2 size={16} />
                  </button>
                </div>
              </div>

              <div className="toolbar">
                <div className="search-box">
                  <Search size={17} />
                  <input
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search saved bookmarks..."
                  />
                  <kbd>SEARCH</kbd>
                </div>

                <button
                  className="toolbar-button"
                  onClick={() => void reload()}
                  title="Refresh data"
                >
                  <RefreshCw size={15} /> Refresh
                </button>

                <button
                  className="toolbar-button"
                  onClick={exportData}
                >
                  <ArrowUpRight size={15} /> Export
                </button>

                <button
                  className="toolbar-button"
                  onClick={() => importInputRef.current?.click()}
                >
                  <Upload size={15} /> Import
                </button>

                <input
                  ref={importInputRef}
                  type="file"
                  accept=".json,application/json"
                  hidden
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void importData(file);
                    event.target.value = "";
                  }}
                />

                <button
                  className="toolbar-button"
                  onClick={addCustomColumn}
                >
                  <Plus size={15} /> Add column
                </button>
              </div>

              {error && (
                <div className="auth-error" role="alert">
                  {error}
                  <button
                    className="toolbar-button"
                    onClick={() => void reload()}
                  >
                    Retry
                  </button>
                </div>
              )}

              {loading ? (
                <div className="empty-state">
                  <RefreshCw size={25} />
                  <h3>Loading your workspace...</h3>
                  <p>
                    Fetching categories, bookmarks and columns from the server.
                  </p>
                </div>
              ) : view === "table" ? (
                <div className="data-table-wrap">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>RESOURCE NAME</th>
                        <th>URL</th>
                        <th>CATEGORY</th>
                        <th>DESCRIPTION</th>
                        {columns.map((column) => (
                          <th key={column._id}>
                            {column.name.toUpperCase()}
                          </th>
                        ))}
                        <th>ACTIONS</th>
                      </tr>
                    </thead>

                    <SortableContext
                      items={visibleBookmarks.map(
                        (item) => `bookmark:${item._id}`
                      )}
                      strategy={verticalListSortingStrategy}
                    >
                      <tbody>
                        {visibleBookmarks.map((item, index) => (
                          <SortableBookmarkRow
                            key={item._id}
                            id={`bookmark:${item._id}`}
                          >
                            <td className="row-number">
                              {String(index + 1).padStart(3, "0")}
                            </td>

                            <td>
                              <button
                                className="cell-edit cell-title"
                                title="Click to edit title"
                                onClick={() => void editCell(item, "title")}
                              >
                                {item.title}
                              </button>
                            </td>

                            <td>
                              <button
                                className="cell-edit cell-url"
                                title="Click to edit URL"
                                onClick={() => void editCell(item, "url")}
                              >
                                {item.url.replace(/^https?:\/\//, "")}
                              </button>
                            </td>

                            <td>
                              {categories.find(
                                (category) =>
                                  category._id === item.categoryId
                              )?.name || "Uncategorised"}
                            </td>

                            <td>
                              <button
                                className="cell-edit"
                                title="Click to edit description"
                                onClick={() =>
                                  void editCell(item, "description")
                                }
                              >
                                {item.description || "—"}
                              </button>
                            </td>

                            {columns.map((column) => {
                              const value =
                                item.customFields?.[column.key];

                              return (
                                <td key={column._id}>
                                  <button
                                    className="cell-edit"
                                    title={`Click to edit ${column.name}`}
                                    onClick={() =>
                                      void editCell(item, "title", column)
                                    }
                                  >
                                    {value == null || value === ""
                                      ? "＋ Add value"
                                      : String(value)}
                                  </button>
                                </td>
                              );
                            })}

                            <td>
                              <div className="table-actions">
                                <button
                                  type="button"
                                  title="Edit bookmark"
                                  onClick={() => editBookmark(item)}
                                >
                                  EDIT
                                </button>

                                <a
                                  href={item.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  title="Open resource"
                                >
                                  <ExternalLink size={15} />
                                </a>

                                <button
                                  title="Delete bookmark"
                                  onClick={() => void removeBookmark(item)}
                                >
                                  <Trash2 size={15} />
                                </button>
                              </div>
                            </td>
                          </SortableBookmarkRow>
                        ))}
                      </tbody>
                    </SortableContext>
                  </table>

                  {visibleBookmarks.length === 0 && (
                    <div className="table-empty">
                      No resources found. Add a bookmark to get started.
                    </div>
                  )}
                </div>
              ) : (
                <div
                  className={`bookmark-grid ${
                    view === "list" ? "list-view" : ""
                  }`}
                >
                  <SortableContext
                    items={visibleBookmarks.map(
                      (item) => `bookmark:${item._id}`
                    )}
                    strategy={
                      view === "grid"
                        ? rectSortingStrategy
                        : verticalListSortingStrategy
                    }
                  >
                    {visibleBookmarks.map((item, index) => (
                      <SortableBookmarkCard
                        key={item._id}
                        id={`bookmark:${item._id}`}
                        className="bookmark-card"
                      >
                        <div className="bookmark-card-top">
                          <div className="resource-icon">
                            {item.title.slice(0, 1).toUpperCase()}
                          </div>

                          <span className="resource-number">
                            #{String(index + 1).padStart(3, "0")}
                          </span>

                          <button
                            className="delete-button"
                            title="Delete bookmark"
                            onClick={() => void removeBookmark(item)}
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>

                        <div className="bookmark-card-body">
                          <div className="bookmark-category">
                            {categories.find(
                              (category) =>
                                category._id === item.categoryId
                            )?.name || "Uncategorised"}
                          </div>

                          <h3>{item.title}</h3>
                          <p>
                            {item.description || "No description added."}
                          </p>

                          <div className="bookmark-url">
                            {item.url.replace(/^https?:\/\//, "")}
                          </div>

                          {columns.some(
                            (column) =>
                              item.customFields?.[column.key] != null
                          ) && (
                            <div className="custom-fields">
                              {columns.map((column) => {
                                const value =
                                  item.customFields?.[column.key];

                                if (value == null || value === "") {
                                  return null;
                                }

                                return (
                                  <div
                                    className="custom-field"
                                    key={column._id}
                                  >
                                    <span>{column.name}</span>
                                    <strong>{String(value)}</strong>
                                  </div>
                                );
                              })}
                            </div>
                          )}
                        </div>

                        <div className="bookmark-card-footer">
                          <span>
                            <span className="mini-status" /> SAVED RESOURCE
                          </span>

                          <button
                            type="button"
                            className="toolbar-button"
                            onClick={() => editBookmark(item)}
                          >
                            EDIT
                          </button>

                          <a
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            OPEN <ExternalLink size={14} />
                          </a>
                        </div>
                      </SortableBookmarkCard>
                    ))}
                  </SortableContext>

                  {visibleBookmarks.length === 0 && (
                    <div className="empty-state">
                      <Search size={28} />
                      <h3>
                        {search
                          ? "No matching resources"
                          : "No resources here yet"}
                      </h3>
                      <p>
                        Add a bookmark or choose another collection to get
                        started.
                      </p>
                      <button
                        className="primary-button"
                        onClick={addBookmark}
                      >
                        <Plus size={16} /> Add bookmark
                      </button>
                    </div>
                  )}
                </div>
              )}
            </section>

            {showSettings && (
              <section className="settings-panel">
                <div className="settings-panel-heading">
                  <h2>
                    <Settings2 size={17} /> WORKSPACE SETTINGS
                  </h2>
                  <button
                    className="tiny-icon-button"
                    onClick={() => setShowSettings(false)}
                  >
                    ✕
                  </button>
                </div>

                <p>Manage your workspace preferences.</p>

                <div className="settings-row">
                  <span>Appearance</span>
                  <button
                    className="toolbar-button"
                    onClick={() => setDark(!dark)}
                  >
                    {dark ? <Sun size={15} /> : <Moon size={15} />}
                    {dark ? "Light mode" : "Dark mode"}
                  </button>
                </div>

                <div className="settings-row">
                  <span>Download a backup of your database data</span>
                  <button
                    className="toolbar-button"
                    onClick={exportData}
                  >
                    Export JSON
                  </button>
                </div>

                <section className="column-manager">
                  <h3>FIELD CONFIGURATION</h3>
                  <p>Rename or remove your custom spreadsheet fields.</p>

                  {columns.length === 0 ? (
                    <p>No custom columns yet. Add one to get started.</p>
                  ) : (
                    columns.map((column) => (
                      <div
                        className="column-manager-row"
                        key={column._id}
                      >
                        <div>
                          <strong>{column.name}</strong>
                          <small>{column.type.toUpperCase()}</small>
                        </div>

                        <div className="column-manager-actions">
                          <button
                            onClick={() => void manageColumn(column)}
                          >
                            RENAME
                          </button>

                          <button
                            className="danger"
                            onClick={() => void removeColumn(column)}
                          >
                            DELETE
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </section>
              </section>
            )}

            <footer className="main-footer">
              <span>CSE_PLAYBOOK © 2026</span>
              <span>BUILT FOR CURIOSITY ✳</span>
              <span>
                DATABASE WORKSPACE <ChevronDown size={13} />
              </span>
            </footer>
          </main>
        </div>

        <BookmarkEditor
          isOpen={showBookmarkEditor}
          bookmark={editingBookmark}
          categories={categories}
          columns={columns}
          onSave={saveBookmark}
          onClose={closeBookmarkEditor}
        />

        <WorkspaceItemEditor
          isOpen={workspaceEditorMode !== null}
          mode={workspaceEditorMode ?? "collection"}
          onSave={saveWorkspaceItem}
          onClose={() => setWorkspaceEditorMode(null)}
        />
      </div>
    </DndContext>
  );
}
