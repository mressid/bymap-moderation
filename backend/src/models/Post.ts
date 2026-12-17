import { Schema, model, InferSchemaType } from 'mongoose';

export const POST_STATUSES = ['visible', 'removed'] as const;

const postSchema = new Schema(
  {
    author: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    zone: { type: Schema.Types.ObjectId, ref: 'Zone', required: true },
    text: { type: String, required: true },
    status: { type: String, enum: POST_STATUSES, default: 'visible', required: true },
  },
  { timestamps: true },
);

// Full-text index: lets the queue search posts by word without scanning every document.
postSchema.index({ text: 'text' });

export type PostDoc = InferSchemaType<typeof postSchema>;
export const Post = model('Post', postSchema);
