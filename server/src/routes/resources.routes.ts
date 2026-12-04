
import { Router } from "express";
import mongoose from "mongoose";
import { z } from "zod";
import { requireAuth } from "../middleware/auth.js";
import Category from "../models/Category.js";
import Bookmark from "../models/Bookmark.js";
import CustomColumn from "../models/CustomColumn.js";

const router = Router();

router.use(requireAuth);

const objectIdSchema = z.string().refine(
  (value) => mongoose.isValidObjectId(value),
  "Invalid ID"
);

const categorySchema = z.object({
  name: z.string().trim().min(1).max(80),
});

const categoryUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    position: z.number().int().min(0).optional(),
  })
  .refine((data) => Object.keys(data).length > 0, {
    message: "At least one field is required",
  });

const bookmarkSchema = z.object({
  title: z.string().trim().min(1).max(150),
  url: z.string().trim().url().max(2048).refine((value) => {
    try {
      return ["http:", "https:"].includes(new URL(value).protocol);
    } catch {
      return false;
    }
  }, "Only HTTP and HTTPS URLs are allowed"),
  description: z.string().trim().max(1000).optional(),
  categoryId: z.string().nullable().optional(),
  isFavorite: z.boolean().optional(),
  position: z.number().int().min(0).optional(),
  customFields: z.record(
    z.string().regex(/^[a-z][a-zA-Z0-9_]{0,39}$/),
    z.union([z.string().max(1000), z.number(), z.boolean(), z.null()])
  ).optional(),
});

const bookmarkUpdateSchema = bookmarkSchema.partial();

function getOwnerId(req: import("express").Request) {
  return req.userId!;
}

async function validateCustomFields(
  ownerId: string,
  fields: Record<string, string | number | boolean | null> | undefined
): Promise<boolean> {
  if (!fields) return true;

  const keys = Object.keys(fields);
  if (keys.length === 0) return true;

  const columns = await CustomColumn.find({
    ownerId,
    key: { $in: keys },
  });

  if (columns.length !== keys.length) return false;

  return columns.every((column) => {
    const value = fields[column.key];

    if (value === null) return true;

    switch (column.type) {
      case "text":
        return typeof value === "string";

      case "url":
        if (typeof value !== "string") return false;
        try {
          return ["http:", "https:"].includes(new URL(value).protocol);
        } catch {
          return false;
        }

      case "number":
        return typeof value === "number" && Number.isFinite(value);

      case "date":
        return (
          typeof value === "string" &&
          /^\d{4}-\d{2}-\d{2}$/.test(value) &&
          !Number.isNaN(Date.parse(`${value}T00:00:00Z`))
        );

      case "checkbox":
        return typeof value === "boolean";

      case "select":
        return (
          typeof value === "string" &&
          column.options.includes(value)
        );

      default:
        return false;
    }
  });
}

// ---------------- CATEGORIES ----------------

// List the logged-in user's categories
router.get("/categories", async (req, res) => {
  try {
    const categories = await Category.find({
      ownerId: getOwnerId(req),
    }).sort({ position: 1, createdAt: 1 });

    return res.json({ categories });
  } catch {
    return res.status(500).json({ message: "Could not fetch categories." });
  }
});

// Create a category
router.post("/categories", async (req, res) => {
  const parsed = categorySchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({ message: "Invalid category name." });
  }

  try {
    const category = await Category.create({
      ...parsed.data,
      ownerId: getOwnerId(req),
    });

    return res.status(201).json({ category });
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      return res.status(409).json({
        message: "A category with that name already exists.",
      });
    }

    return res.status(500).json({ message: "Could not create category." });
  }
});

// Rename or reorder a category
router.patch("/categories/:id", async (req, res) => {
  if (!objectIdSchema.safeParse(req.params.id).success) {
    return res.status(400).json({ message: "Invalid category ID." });
  }

  const parsed = categoryUpdateSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({ message: "Invalid category update." });
  }

  try {
    const category = await Category.findOneAndUpdate(
      {
        _id: req.params.id,
        ownerId: getOwnerId(req),
      },
      { $set: parsed.data },
      { new: true, runValidators: true }
    );

    if (!category) {
      return res.status(404).json({ message: "Category not found." });
    }

    return res.json({ category });
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === 11000
    ) {
      return res.status(409).json({
        message: "Category name already exists.",
      });
    }

    return res.status(500).json({ message: "Could not update category." });
  }
});

// Delete a category; its bookmarks become uncategorised
router.delete("/categories/:id", async (req, res) => {
  if (!objectIdSchema.safeParse(req.params.id).success) {
    return res.status(400).json({ message: "Invalid category ID." });
  }

  try {
    const ownerId = getOwnerId(req);

    const category = await Category.findOneAndDelete({
      _id: req.params.id,
      ownerId,
    });

    if (!category) {
      return res.status(404).json({ message: "Category not found." });
    }

    await Bookmark.updateMany(
      { ownerId, categoryId: category._id },
      { $set: { categoryId: null } }
    );

    return res.json({ message: "Category deleted." });
  } catch {
    return res.status(500).json({ message: "Could not delete category." });
  }
});

// ---------------- BOOKMARKS ----------------

// List bookmarks; optionally filter by category or search term
router.get("/bookmarks", async (req, res) => {
  try {
    const ownerId = getOwnerId(req);
    const filter: Record<string, unknown> = { ownerId };

    const categoryId = req.query.categoryId;

    if (typeof categoryId === "string") {
      if (categoryId === "uncategorised") {
        filter.categoryId = null;
      } else {
        if (!objectIdSchema.safeParse(categoryId).success) {
          return res.status(400).json({ message: "Invalid category ID." });
        }

        filter.categoryId = new mongoose.Types.ObjectId(categoryId);
      }
    }

    const search =
      typeof req.query.search === "string"
        ? req.query.search.trim().slice(0, 100)
        : "";

    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

      filter.$or = [
        { title: { $regex: escaped, $options: "i" } },
        { url: { $regex: escaped, $options: "i" } },
        { description: { $regex: escaped, $options: "i" } },
      ];
    }

    const bookmarks = await Bookmark.find(filter)
      .sort({ position: 1, createdAt: -1 })
      .limit(500);

    return res.json({ bookmarks });
  } catch {
    return res.status(500).json({ message: "Could not fetch bookmarks." });
  }
});

// Create a bookmark
router.post("/bookmarks", async (req, res) => {
  const parsed = bookmarkSchema.safeParse(req.body);

  if (!parsed.success) {
    return res.status(400).json({ message: "Invalid bookmark data." });
  }

  try {
    const ownerId = getOwnerId(req);
    const data = parsed.data;

    if (data.categoryId) {
      const category = await Category.findOne({
        _id: data.categoryId,
        ownerId,
      });

      if (!category) {
        return res.status(400).json({
          message: "Category does not exist in your workspace.",
        });
      }
    }

    if (!(await validateCustomFields(ownerId, data.customFields))) {
      return res.status(400).json({
        message: "Invalid custom field values or column configuration.",
      });
    }

    const bookmark = await Bookmark.create({
      title: data.title,
      url: data.url,
      ...(data.description !== undefined
        ? { description: data.description }
        : {}),
      ...(data.isFavorite !== undefined
        ? { isFavorite: data.isFavorite }
        : {}),
      ...(data.position !== undefined
        ? { position: data.position }
        : {}),
      ...(data.customFields !== undefined
        ? { customFields: data.customFields }
        : {}),
      ownerId,
      categoryId: data.categoryId || null,
    });

    return res.status(201).json({ bookmark });
  } catch {
    return res.status(500).json({ message: "Could not create bookmark." });
  }
});

// Edit or move a bookmark
router.patch("/bookmarks/:id", async (req, res) => {
  if (!objectIdSchema.safeParse(req.params.id).success) {
    return res.status(400).json({ message: "Invalid bookmark ID." });
  }

  const parsed = bookmarkUpdateSchema.safeParse(req.body);

  if (!parsed.success || Object.keys(parsed.data ?? {}).length === 0) {
    return res.status(400).json({ message: "Invalid bookmark update." });
  }

  try {
    const ownerId = getOwnerId(req);
    const data = parsed.data;

    if (data.categoryId) {
      const category = await Category.findOne({
        _id: data.categoryId,
        ownerId,
      });

      if (!category) {
        return res.status(400).json({
          message: "Category does not exist in your workspace.",
        });
      }
    }

    if (!(await validateCustomFields(ownerId, data.customFields))) {
      return res.status(400).json({
        message: "Invalid custom field values or column configuration.",
      });
    }

    const bookmark = await Bookmark.findOneAndUpdate(
      { _id: req.params.id, ownerId },
      {
        $set: {
          ...data,
          ...(data.categoryId !== undefined
            ? { categoryId: data.categoryId || null }
            : {}),
        },
      },
      { new: true, runValidators: true }
    );

    if (!bookmark) {
      return res.status(404).json({ message: "Bookmark not found." });
    }

    return res.json({ bookmark });
  } catch {
    return res.status(500).json({ message: "Could not update bookmark." });
  }
});

// Delete a bookmark
router.delete("/bookmarks/:id", async (req, res) => {
  if (!objectIdSchema.safeParse(req.params.id).success) {
    return res.status(400).json({ message: "Invalid bookmark ID." });
  }

  try {
    const bookmark = await Bookmark.findOneAndDelete({
      _id: req.params.id,
      ownerId: getOwnerId(req),
    });

    if (!bookmark) {
      return res.status(404).json({ message: "Bookmark not found." });
    }

    return res.json({ message: "Bookmark deleted." });
  } catch {
    return res.status(500).json({ message: "Could not delete bookmark." });
  }
});

export default router;
