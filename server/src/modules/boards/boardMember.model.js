import mongoose from 'mongoose';

export const boardRoles = ['owner', 'editor', 'viewer'];

const boardMemberSchema = new mongoose.Schema(
  {
    board: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Board',
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    role: {
      type: String,
      enum: boardRoles,
      required: true,
    },
  },
  { timestamps: true },
);

// Each user can only have one membership per board.
boardMemberSchema.index({ board: 1, user: 1 }, { unique: true });
// Fast lookup: "which boards does this user belong to?"
boardMemberSchema.index({ user: 1, role: 1 });

export const BoardMember = mongoose.model('BoardMember', boardMemberSchema);

