import mongoose from 'mongoose';

export const orgRoles = ['owner', 'admin', 'member', 'viewer'];

const orgMemberSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    organization: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
    },
    role: {
      type: String,
      enum: orgRoles,
      default: 'member',
    },
  },
  { timestamps: true },
);

// Each user can only have one membership per organization.
orgMemberSchema.index({ organization: 1, user: 1 }, { unique: true });
// Fast lookup: "which orgs does this user belong to?"
orgMemberSchema.index({ user: 1 });

export const OrgMember = mongoose.model('OrgMember', orgMemberSchema);

