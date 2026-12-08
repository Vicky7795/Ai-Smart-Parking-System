import dotenv from 'dotenv';
import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';
import Booking from '../models/Booking.js';
import { istDayStart } from '../config/time.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.resolve(__dirname, '../.env') });

const LEGACY_NAIVE_OFFSET_MS = (5 * 60 + 30) * 60 * 1000;
const applyChanges = process.argv.includes('--apply');

async function run() {
  if (!process.env.MONGODB_URI) {
    console.error('MONGODB_URI is not configured in environment.');
    process.exit(1);
  }

  await mongoose.connect(process.env.MONGODB_URI);

  const filter = {
    startAt: { $exists: true, $ne: null },
    $or: [
      { timeModel: { $exists: false } },
      { timeModel: { $ne: 2 } }
    ]
  };

  const candidates = await Booking.find(filter).sort({ createdAt: 1 });
  console.log(`Mode: ${applyChanges ? 'APPLY' : 'DRY-RUN (no writes)'}`);
  console.log(`Bookings matching migration criteria: ${candidates.length}`);

  const previewCount = Math.min(3, candidates.length);
  for (let i = 0; i < previewCount; i++) {
    const doc = candidates[i];
    const newStartAt = new Date(doc.startAt.getTime() - LEGACY_NAIVE_OFFSET_MS);
    const newEndAt = doc.endAt ? new Date(doc.endAt.getTime() - LEGACY_NAIVE_OFFSET_MS) : null;
    const newBookingDate = istDayStart(newStartAt);

    console.log(`Example ${i + 1} (${doc._id}):`);
    console.log('  BEFORE:', {
      bookingDate: doc.bookingDate?.toISOString(),
      startAt: doc.startAt?.toISOString(),
      endAt: doc.endAt?.toISOString(),
      timeModel: doc.timeModel ?? null
    });
    console.log('  AFTER: ', {
      bookingDate: newBookingDate.toISOString(),
      startAt: newStartAt.toISOString(),
      endAt: newEndAt ? newEndAt.toISOString() : null,
      timeModel: 2
    });
  }

  if (applyChanges && candidates.length > 0) {
    let updated = 0;
    for (const doc of candidates) {
      const newStartAt = new Date(doc.startAt.getTime() - LEGACY_NAIVE_OFFSET_MS);
      const newEndAt = doc.endAt ? new Date(doc.endAt.getTime() - LEGACY_NAIVE_OFFSET_MS) : undefined;
      const newBookingDate = istDayStart(newStartAt);

      const update = {
        bookingDate: newBookingDate,
        startAt: newStartAt,
        timeModel: 2
      };
      if (newEndAt) {
        update.endAt = newEndAt;
      }

      const res = await Booking.updateOne(
        { _id: doc._id, $or: [{ timeModel: { $exists: false } }, { timeModel: { $ne: 2 } }] },
        { $set: update }
      );
      if (res.modifiedCount > 0) updated += 1;
    }
    console.log(`Updated ${updated} booking(s).`);
  } else if (!applyChanges) {
    console.log('Dry-run complete. No documents were modified. Pass --apply to write changes.');
  }

  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error('Migration failed:', err.message);
  try {
    await mongoose.disconnect();
  } catch {
    // ignore
  }
  process.exit(1);
});
