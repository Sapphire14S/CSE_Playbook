
import mongoose, { Schema, type InferSchemaType } from "mongoose";

const bookmarkSchema = new Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      maxlength: 150,
    },
    url: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2048,
    },
    description: {
      type: String,
      default: "",
      maxlength: 1000,
    },
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    categoryId: {
      type: Schema.Types.ObjectId,
      ref: "Category",
      default: null,
    },
    position: {
      type: Number,
      default: 0,
    },
    isFavorite: {
      type: Boolean,
      default: false,
    },
    customFields: {
      type: Schema.Types.Mixed,
      default: {},
    },
  },
  { timestamps: true }
);

bookmarkSchema.index({ ownerId: 1, categoryId: 1 });

export type Bookmark = InferSchemaType<typeof bookmarkSchema>;

export default mongoose.model("Bookmark", bookmarkSchema);
