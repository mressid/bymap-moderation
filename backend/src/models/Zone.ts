import { Schema, model, InferSchemaType } from 'mongoose';

// A zone belongs to exactly one city (City 1..n Zone).
const zoneSchema = new Schema({
  name: { type: String, required: true },
  city: { type: Schema.Types.ObjectId, ref: 'City', required: true, index: true },
});

export type ZoneDoc = InferSchemaType<typeof zoneSchema>;
export const Zone = model('Zone', zoneSchema);
