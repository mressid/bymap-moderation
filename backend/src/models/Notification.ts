import { Schema, model, InferSchemaType } from 'mongoose';

// One simulated notification for one user. They are what the "2 per 24 h" cap is counted on,
// including the ones planned in the future by earlier campaigns.
const notificationSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  campaign: { type: Schema.Types.ObjectId, ref: 'Campaign', required: true, index: true },
  sendAt: { type: Date, required: true },
  status: { type: String, enum: ['simulated'], default: 'simulated', required: true },
});
notificationSchema.index({ user: 1, sendAt: 1 }); // the cap looks up one user's sends in a time range

export type NotificationDoc = InferSchemaType<typeof notificationSchema>;
export const Notification = model('Notification', notificationSchema);
