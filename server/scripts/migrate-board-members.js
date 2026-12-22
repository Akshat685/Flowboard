/**
 * Migration: Create BoardMember entries for existing boards.
 *
 * Existing boards have an `owner` field but no corresponding BoardMember documents.
 * This script creates an "owner" membership for every board that lacks one.
 *
 * Usage:
 *   MONGODB_URI=<your-uri> node server/scripts/migrate-board-members.js
 */
import mongoose from 'mongoose';
import dotenv from 'dotenv';
dotenv.config({ path: new URL('../.env', import.meta.url) });

const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) {
  console.error('MONGODB_URI is required');
  process.exit(1);
}

await mongoose.connect(MONGODB_URI);
console.log('Connected to MongoDB');

// Import models after connection
const { Board } = await import('../src/modules/boards/boards.model.js');
const { BoardMember } = await import('../src/modules/boards/boardMember.model.js');

const boards = await Board.find({}).select('_id owner').lean();
console.log(`Found ${boards.length} boards`);

let created = 0;
let skipped = 0;

for (const board of boards) {
  const existing = await BoardMember.findOne({ board: board._id, user: board.owner });
  if (existing) {
    skipped++;
    continue;
  }
  await BoardMember.create({ board: board._id, user: board.owner, role: 'owner' });
  created++;
}

console.log(`Migration complete: ${created} memberships created, ${skipped} already existed`);
await mongoose.disconnect();
process.exit(0);

