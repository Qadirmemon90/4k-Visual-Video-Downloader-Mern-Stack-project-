import { Schema, model, type Types } from 'mongoose';

export interface AuditLogDocument {
  adminId?: Types.ObjectId;
  action: string;
  target?: string;
  summary: string;
  ipHash: string;
  requestId: string;
  createdAt: Date;
}

const auditLogSchema = new Schema<AuditLogDocument>({
  adminId: { type: Schema.Types.ObjectId, ref: 'Admin', index: true },
  action: { type: String, required: true, index: true, maxlength: 80 },
  target: { type: String, maxlength: 180 },
  summary: { type: String, required: true, maxlength: 500 },
  ipHash: { type: String, required: true },
  requestId: { type: String, required: true, maxlength: 128 },
}, { timestamps: { createdAt: true, updatedAt: false }, versionKey: false });

auditLogSchema.index({ createdAt: -1 });
export const AuditLog = model<AuditLogDocument>('AuditLog', auditLogSchema);
