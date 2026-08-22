import { Schema, model } from 'mongoose';
import { platforms, type Platform } from '../shared.js';

export interface DownloadJobDocument {
  platform: Platform;
  tokenHash: string;
  encryptedUrl: string;
  iv: string;
  authTag: string;
  formats: Array<{ id: string; label: string; container: string; quality?: string; estimatedBytes?: number }>;
  expiresAt: Date;
  usedAt?: Date;
  createdAt: Date;
}

const formatSchema = new Schema({ id: { type: String, required: true }, label: String, container: String, quality: String, estimatedBytes: Number }, { _id: false });
const downloadJobSchema = new Schema<DownloadJobDocument>({
  platform: { type: String, enum: platforms, required: true, index: true },
  tokenHash: { type: String, required: true, unique: true, index: true },
  encryptedUrl: { type: String, required: true }, iv: { type: String, required: true }, authTag: { type: String, required: true },
  formats: { type: [formatSchema], required: true },
  expiresAt: { type: Date, required: true, index: { expireAfterSeconds: 0 } }, usedAt: Date,
}, { timestamps: { createdAt: true, updatedAt: false }, versionKey: false });
export const DownloadJob = model<DownloadJobDocument>('DownloadJob', downloadJobSchema);
