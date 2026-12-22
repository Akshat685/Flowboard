import mongoose from 'mongoose';

export const orgPlans = ['free', 'pro', 'enterprise'];

const organizationSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      maxlength: 60,
      match: /^[a-z0-9](?:[a-z0-9-]{0,58}[a-z0-9])?$/,
    },
    plan: { type: String, enum: orgPlans, default: 'free' },
  },
  { timestamps: true },
);

organizationSchema.index({ slug: 1 }, { unique: true });

export const Organization = mongoose.model('Organization', organizationSchema);

