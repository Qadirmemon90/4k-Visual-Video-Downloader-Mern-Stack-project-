import { Schema, model } from 'mongoose';

export interface AdminDocument {
  email: string;
  passwordHash: string;
  enabled: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const adminSchema = new Schema<AdminDocument>({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
  passwordHash: { type: String, required: true, select: false },
  enabled: { type: Boolean, default: true },
}, { timestamps: true, versionKey: false });

export const Admin = model<AdminDocument>('Admin', adminSchema);
