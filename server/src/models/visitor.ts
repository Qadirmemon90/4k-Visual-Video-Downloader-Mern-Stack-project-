import { Schema, model } from 'mongoose';

export const VISITOR_ACTIVE_WINDOW_MS = 5 * 60_000;

export interface VisitorDocument {
  visitorHash: string;
  firstSeenAt: Date;
  lastSeenAt: Date;
  heartbeatCount: number;
}

const visitorSchema = new Schema<VisitorDocument>({
  visitorHash: { type: String, required: true, unique: true, index: true, maxlength: 64 },
  firstSeenAt: { type: Date, required: true },
  lastSeenAt: { type: Date, required: true, index: true },
  heartbeatCount: { type: Number, default: 0, min: 0 },
}, { versionKey: false });

visitorSchema.index({ lastSeenAt: -1 });

export const Visitor = model<VisitorDocument>('Visitor', visitorSchema);

export async function getVisitorCounts(now = new Date()) {
  const activeSince = new Date(now.getTime() - VISITOR_ACTIVE_WINDOW_MS);
  const [liveUsers, lifetimeVisitors] = await Promise.all([
    Visitor.countDocuments({ lastSeenAt: { $gte: activeSince } }),
    Visitor.estimatedDocumentCount(),
  ]);
  return { liveUsers, lifetimeVisitors, activeWindowMinutes: VISITOR_ACTIVE_WINDOW_MS / 60_000 };
}
