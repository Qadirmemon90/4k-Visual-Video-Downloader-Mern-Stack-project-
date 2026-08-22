import { Schema, model } from 'mongoose';
import { platforms, type Platform } from '../shared.js';

export interface DownloadMetricDocument {
  platform: Platform;
  success: boolean;
  processingMs: number;
  bytes: number;
  errorCategory?: string;
  createdAt: Date;
}

const downloadMetricSchema = new Schema<DownloadMetricDocument>({
  platform: { type: String, enum: platforms, required: true, index: true },
  success: { type: Boolean, required: true, index: true },
  processingMs: { type: Number, required: true, min: 0 },
  bytes: { type: Number, default: 0, min: 0 },
  errorCategory: { type: String, maxlength: 100 },
}, { timestamps: { createdAt: true, updatedAt: false }, versionKey: false });

downloadMetricSchema.index({ createdAt: -1 });
export const DownloadMetric = model<DownloadMetricDocument>('DownloadMetric', downloadMetricSchema);
