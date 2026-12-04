
import mongoose, { Schema, type InferSchemaType } from "mongoose";

const categorySchema = new Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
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

categorySchema.index(
  { ownerId: 1, name: 1 },
  { unique: true }
);

export type Category = InferSchemaType<typeof categorySchema>;

export default mongoose.model("Category", categorySchema);
