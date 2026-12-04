
import type { ReactNode } from "react";
import { useDroppable } from "@dnd-kit/core";
import { useSortable } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";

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
      {...attributes}
      {...listeners}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.45 : 1,
        position: "relative",
        zIndex: isDragging ? 2 : undefined,
        cursor: "grab",
      }}
    >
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
      {...attributes}
      {...listeners}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.4 : 1,
        position: "relative",
        zIndex: isDragging ? 2 : undefined,
        cursor: "grab",
      }}
    >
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
      {...attributes}
      {...listeners}
      style={{
        transform: CSS.Transform.toString(transform),
        transition,
        opacity: isDragging ? 0.4 : 1,
        position: "relative",
        zIndex: isDragging ? 2 : undefined,
        cursor: "grab",
      }}
    >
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
