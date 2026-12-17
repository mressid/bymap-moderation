import { Schema, model, InferSchemaType } from 'mongoose';

const citySchema = new Schema({
  name: { type: String, required: true, unique: true },
});

export type CityDoc = InferSchemaType<typeof citySchema>;
export const City = model('City', citySchema);
