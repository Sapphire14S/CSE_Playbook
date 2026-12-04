
import type { ReactNode } from "react";
import { useDroppable } from "@dnd-kit/core";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { GripVertical } from "lucide-react";

type SortableProps = {
  id: string;
  children: ReactNode;
  className?: string;
};

// Draggable collection row
export function SortableCategoryRow({
  id,
  children,
}: SortableProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id,
    data: { type: "category" },
  });

  return (
    <div
      ref={setNodeRef}
      className="category-row"
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.45 : 1,
        position: "relative",
        zIndex: isDragging ? 2 : undefined,
      }}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        className="drag-handle"
        title="Drag to reorder collection"
        {...attributes}
        {...listeners}
      >
        <GripVertical size={14} />
      </button>

      {children}
    </div>
  );
}

// Draggable bookmark card (Grid and List views)
export function SortableBookmarkCard({
  id,
  children,
  className,
}: SortableProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id,
    data: { type: "bookmark" },
  });

  return (
    <article
      ref={setNodeRef}
      className={className}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.4 : 1,
        position: "relative",
        zIndex: isDragging ? 2 : undefined,
      }}
    >
      <button
        ref={setActivatorNodeRef}
        type="button"
        className="drag-handle bookmark-drag-handle"
        title="Drag bookmark"
        {...attributes}
        {...listeners}
      >
        <GripVertical size={15} />
      </button>

      {children}
    </article>
  );
}

// Draggable bookmark row (Table view)
export function SortableBookmarkRow({
  id,
  children,
}: SortableProps) {
  const {
    attributes,
    listeners,
    setNodeRef,
    setActivatorNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id,
    data: { type: "bookmark" },
  });

  return (
    <tr
      ref={setNodeRef}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.4 : 1,
        position: "relative",
        zIndex: isDragging ? 2 : undefined,
      }}
    >
      <td className="drag-cell">
        <button
          ref={setActivatorNodeRef}
          type="button"
          className="drag-handle"
          title="Drag bookmark"
          {...attributes}
          {...listeners}
        >
          <GripVertical size={14} />
        </button>
      </td>

      {children}
    </tr>
  );
}

// Drop target for moving bookmarks to Uncategorised
export function UncategorisedDropTarget({
  children,
}: {
  children: ReactNode;
}) {
  const { setNodeRef, isOver } = useDroppable({
    id: "uncategorised",
    data: { type: "uncategorised" },
  });

  return (
    <div
      ref={setNodeRef}
      style={{
        borderRadius: 8,
        background: isOver
          ? "rgba(59, 130, 246, 0.12)"
          : undefined,
        transition: "background 150ms ease",
      }}
    >
      {children}
    </div>
  );
}
