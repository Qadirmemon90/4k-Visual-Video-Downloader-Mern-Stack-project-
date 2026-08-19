import { Schema, model } from 'mongoose';

export interface ContactMessageDocument {
  name: string;
  email: string;
  subject: string;
  message: string;
  status: 'unread' | 'read' | 'archived';
  ipHash: string;
  notificationStatus: 'disabled' | 'pending' | 'sending' | 'sent' | 'failed';
  notificationRecipients: string[];
  notificationAttempts: number;
  notificationError?: string;
  notificationNextAttemptAt?: Date;
  notificationLockedUntil?: Date;
  notificationSentAt?: Date;
  createdAt: Date;
}

const contactMessageSchema = new Schema<ContactMessageDocument>({
  name: { type: String, required: true, maxlength: 100 },
  email: { type: String, required: true, lowercase: true, trim: true, maxlength: 320 },
  subject: { type: String, required: true, maxlength: 180 },
  message: { type: String, required: true, maxlength: 5000 },
  status: { type: String, enum: ['unread', 'read', 'archived'], default: 'unread', index: true },
  ipHash: { type: String, required: true },
  notificationStatus: { type: String, enum: ['disabled', 'pending', 'sending', 'sent', 'failed'], default: 'disabled', index: true },
  notificationRecipients: { type: [String], default: [] },
  notificationAttempts: { type: Number, default: 0, min: 0 },
  notificationError: { type: String, maxlength: 500 },
  notificationNextAttemptAt: { type: Date, index: true },
  notificationLockedUntil: { type: Date },
  notificationSentAt: { type: Date },
}, { timestamps: { createdAt: true, updatedAt: false }, versionKey: false });
contactMessageSchema.index({ createdAt: -1 });
contactMessageSchema.index({ notificationStatus: 1, notificationNextAttemptAt: 1 });
export const ContactMessage = model<ContactMessageDocument>('ContactMessage', contactMessageSchema);
