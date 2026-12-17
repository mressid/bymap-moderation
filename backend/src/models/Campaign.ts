import { Schema, model, InferSchemaType } from 'mongoose';
import { CAMPAIGN_TARGET_TYPES } from '../constants';

// A simulated notification campaign: nothing is ever really sent.
const campaignSchema = new Schema(
  {
    name: { type: String, required: true },
    message: { type: String, required: true },
    target: {
      type: { type: String, enum: CAMPAIGN_TARGET_TYPES, required: true },
      id: { type: Schema.Types.ObjectId }, // city or zone, depending on target.type
    },
    startAt: { type: Date, required: true },
    // control group: users kept out of the sending, chosen at random from the seed (the same seed gives the same group)
    controlGroup: { type: Boolean, default: false },
    seed: { type: String },
    controlUsers: [{ type: Schema.Types.ObjectId, ref: 'User' }],
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    // the send plan as computed when the campaign was created (audience, counts, sends per hour)
    plan: { type: Schema.Types.Mixed, required: true },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

export type CampaignDoc = InferSchemaType<typeof campaignSchema>;
export const Campaign = model('Campaign', campaignSchema);
