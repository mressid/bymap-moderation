import { Schema, model, InferSchemaType } from 'mongoose';

import { ROLES, USER_STATUSES } from '../constants';

const userSchema = new Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // Only the bcrypt hash is stored, never the password itself.
    passwordHash: { type: String, required: true },
    role: { type: String, enum: ROLES, default: 'user', required: true },
    status: { type: String, enum: USER_STATUSES, default: 'active', required: true },
    warnings: { type: Number, default: 0 },
    // Home zone of a regular user: this is what a campaign targets (by zone, or by city through the zone).
    zone: { type: Schema.Types.ObjectId, ref: 'Zone', index: true },
  },
  { timestamps: true },
);

export type UserDoc = InferSchemaType<typeof userSchema>;
export const User = model('User', userSchema);
