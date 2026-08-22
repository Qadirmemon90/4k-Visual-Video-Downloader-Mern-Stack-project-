import { Schema, model } from 'mongoose';

export type ContentStatus = 'draft' | 'published' | 'scheduled';
export interface PageDocument {
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  status: ContentStatus;
  visible: boolean;
  publishAt?: Date;
  seo: { title: string; description: string; canonical: string; robots: string; includeInSitemap: boolean };
  createdAt: Date;
  updatedAt: Date;
}

const pageSchema = new Schema<PageDocument>({
  slug: { type: String, required: true, unique: true, index: true, lowercase: true, trim: true },
  title: { type: String, required: true, maxlength: 180 },
  excerpt: { type: String, default: '', maxlength: 500 },
  content: { type: String, default: '', maxlength: 250_000 },
  status: { type: String, enum: ['draft', 'published', 'scheduled'], default: 'draft', index: true },
  visible: { type: Boolean, default: true },
  publishAt: Date,
  seo: {
    title: { type: String, default: '', maxlength: 180 },
    description: { type: String, default: '', maxlength: 500 },
    canonical: { type: String, default: '' },
    robots: { type: String, default: 'index,follow' },
    includeInSitemap: { type: Boolean, default: true },
  },
}, { timestamps: true, versionKey: false });

export const Page = model<PageDocument>('Page', pageSchema);
