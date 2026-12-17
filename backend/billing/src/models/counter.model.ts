import mongoose, { Schema } from 'mongoose';

/** Sequence counters, e.g. { _id: "invoice:<userId>", seq: 12 }. */
const counterSchema = new Schema({
  _id: { type: String, required: true },
  seq: { type: Number, required: true, default: 0 },
});

export const CounterModel = mongoose.model('Counter', counterSchema);

/**
 * Atomically increments and returns the next number. `$inc` + `upsert` is a
 * single MongoDB operation, so two simultaneous requests never get the same number.
 */
export async function nextSequence(key: string): Promise<number> {
  const counter = await CounterModel.findOneAndUpdate(
    { _id: key },
    { $inc: { seq: 1 } },
    { upsert: true, returnDocument: 'after' },
  );
  return counter.seq;
}
