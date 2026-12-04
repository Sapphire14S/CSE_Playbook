
import mongoose, { Schema } from "mongoose";

interface ICustomColumn {
  name: string;
  key: string;
  type: "text" | "url" | "number" | "date" | "select" | "checkbox";
  options: string[];
  ownerId: mongoose.Types.ObjectId;
  position: number;
}

const customColumnSchema = new Schema<ICustomColumn>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 60,
    },
    key: {
      type: String,
      required: true,
      match: /^[a-z][a-zA-Z0-9_]{0,39}$/,
    },
    type: {
      type: String,
      enum: ["text", "url", "number", "date", "select", "checkbox"],
      default: "text",
    },
    options: {
      type: [String],
      default: [],
      validate: {
        validator: (items: string[]) =>
          items.length <= 50 &&
          items.every(
            (item) => item.trim().length > 0 && item.length <= 100
          ),
        message: "Invalid column options.",
      },
    },
    ownerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    position: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

customColumnSchema.index({ ownerId: 1, key: 1 }, { unique: true });

export default mongoose.model<ICustomColumn>(
  "CustomColumn",
  customColumnSchema
);
