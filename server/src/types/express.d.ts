import 'express-serve-static-core';
import type { Logger } from 'pino';
import type { Types } from 'mongoose';

declare module 'express-serve-static-core' {
  interface Request {
    id: string;
    log: Logger;
    adminAuth?: { adminId: Types.ObjectId; sessionId: Types.ObjectId; csrfHash: string; expiresAt: Date };
  }
}
