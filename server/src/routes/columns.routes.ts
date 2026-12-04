
import { Router, type Request } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import CustomColumn from "../models/CustomColumn.js";
import Bookmark from "../models/Bookmark.js";

const router = Router();
router.use(requireAuth);

const columnSchema = z.object({
  name: z.string().trim().min(1).max(60),
  key: z.string().regex(/^[a-z][a-zA-Z0-9_]{0,39}$/),
  type: z.enum(["text", "url", "number", "date", "select", "checkbox"]),
  options: z.array(z.string().trim().min(1).max(100)).max(50).optional(),
  position: z.number().int().min(0).optional(),
});

const idIsValid = (id: string) => mongoose.isValidObjectId(id);

function getOwnerId(req: Request): mongoose.Types.ObjectId | null {
  if (!req.userId || !mongoose.isValidObjectId(req.userId)) {
    return null;
  }

  return new mongoose.Types.ObjectId(req.userId);
}

router.get("/", async (req, res) => {
  const ownerId = getOwnerId(req);

  if (!ownerId) {
    return res.status(401).json({ message: "Authentication required." });
  }

  try {
    const columns = await CustomColumn.find({ ownerId })
      .sort({ position: 1, createdAt: 1 });

    return res.json({ columns });
  } catch {
    return res.status(500).json({ message: "Could not fetch columns." });
  }
});

router.post("/", async (req, res) => {
  const ownerId = getOwnerId(req);

  if (!ownerId) {
    return res.status(401).json({ message: "Authentication required." });
  }

  const parsed = columnSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({ message: "Invalid column configuration." });
  }

  if (
    parsed.data.type !== "select" &&
    parsed.data.options?.length
  ) {
    return res.status(400).json({
      message: "Options are only supported for select columns.",
    });
  }

  try {
    const column = await CustomColumn.create({
      ...parsed.data,
      options: parsed.data.options ?? [],
      position: parsed.data.position ?? 0,
      ownerId,
    });

    return res.status(201).json({ column });
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      return res.status(409).json({
        message: "A column with this key already exists.",
      });
    }

    return res.status(500).json({ message: "Could not create column." });
  }
});

router.patch("/:id", async (req, res) => {
  const ownerId = getOwnerId(req);

  if (!ownerId) {
    return res.status(401).json({ message: "Authentication required." });
  }

  if (!idIsValid(req.params.id)) {
    return res.status(400).json({ message: "Invalid column ID." });
  }

  const parsed = columnSchema.partial().safeParse(req.body);

  if (!parsed.success || Object.keys(parsed.data ?? {}).length === 0) {
    return res.status(400).json({ message: "Invalid column update." });
  }

  try {
    const existing = await CustomColumn.findOne({
      _id: req.params.id,
      ownerId,
    });

    if (!existing) {
      return res.status(404).json({ message: "Column not found." });
    }

    const nextType = parsed.data.type ?? existing.type;
    const nextOptions = parsed.data.options ?? existing.options;

    if (nextType !== "select" && nextOptions.length > 0) {
      return res.status(400).json({
        message: "Options are only supported for select columns.",
      });
    }

    Object.assign(existing, parsed.data);
    await existing.save();

    return res.json({ column: existing });
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      return res.status(409).json({
        message: "A column with this key already exists.",
      });
    }

    return res.status(500).json({ message: "Could not update column." });
  }
});

router.delete("/:id", async (req, res) => {
  const ownerId = getOwnerId(req);

  if (!ownerId) {
    return res.status(401).json({ message: "Authentication required." });
  }

  if (!idIsValid(req.params.id)) {
    return res.status(400).json({ message: "Invalid column ID." });
  }

  try {
    const column = await CustomColumn.findOneAndDelete({
      _id: req.params.id,
      ownerId,
    });

    if (!column) {
      return res.status(404).json({ message: "Column not found." });
    }

    // Remove the deleted field from this user's bookmarks.
    await Bookmark.updateMany(
      { ownerId },
      { $unset: { [`customFields.${column.key}`]: "" } }
    );

    return res.json({ message: "Column deleted." });
  } catch {
    return res.status(500).json({ message: "Could not delete column." });
  }
});

export default router;
