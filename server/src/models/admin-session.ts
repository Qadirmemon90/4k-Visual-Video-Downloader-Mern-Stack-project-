import { Schema, model, type Types } from 'mongoose';

export interface AdminSessionDocument {
  adminId: Types.ObjectId;
  tokenHash: string;
  csrfHash: string;
  expiresAt: Date;
  lastSeenAt: Date;
  ipHash: string;
  userAgent: string;
  createdAt: Date;
}

const adminSessionSchema = new Schema<AdminSessionDocument>({
  adminId: { type: Schema.Types.ObjectId, ref: 'Admin', required: true, index: true },
  tokenHash: { type: String, required: true, unique: true, index: true },
  csrfHash: { type: String, required: true },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } },
  lastSeenAt: { type: Date, required: true, default: Date.now },
  ipHash: { type: String, required: true },
  userAgent: { type: String, required: true, maxlength: 512 },
}, { versionKey: false, timestamps: { createdAt: true, updatedAt: false } });

export const AdminSession = model<AdminSessionDocument>('AdminSession', adminSessionSchema);
