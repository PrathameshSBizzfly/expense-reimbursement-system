import crypto from 'node:crypto';
import fs from 'node:fs';
import multer from 'multer';
import { env } from '../config/env.js';
import { ApiError } from '../utils/ApiError.js';
import { deleteReceiptFile, storeReceiptFile } from '../services/file.service.js';

const MIME_EXTENSIONS = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'application/pdf': '.pdf',
};

fs.mkdirSync(env.uploadDir, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, env.uploadDir),
  // Random server-generated name: the uploaded file name is never used as a path.
  filename: (_req, file, cb) => cb(null, `${crypto.randomUUID()}${MIME_EXTENSIONS[file.mimetype]}`),
});

const multerUpload = multer({
  storage,
  limits: { fileSize: env.maxUploadBytes, files: 1, fields: 10 },
  fileFilter: (_req, file, cb) => {
    if (MIME_EXTENSIONS[file.mimetype]) return cb(null, true);
    cb(ApiError.badRequest('Receipt must be a JPG, PNG, WEBP or PDF file'));
  },
}).single('receipt');

// First bytes ("magic numbers") of each allowed file type.
function matchesSignature(buffer, mimetype) {
  const startsWith = (bytes, offset = 0) => bytes.every((b, i) => buffer[offset + i] === b);
  switch (mimetype) {
    case 'image/jpeg':
      return startsWith([0xff, 0xd8, 0xff]);
    case 'image/png':
      return startsWith([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    case 'application/pdf':
      return startsWith([0x25, 0x50, 0x44, 0x46, 0x2d]); // "%PDF-"
    case 'image/webp':
      return startsWith([0x52, 0x49, 0x46, 0x46]) && startsWith([0x57, 0x45, 0x42, 0x50], 8); // RIFF....WEBP
    default:
      return false;
  }
}

/**
 * Handles an optional "receipt" file field. The browser-reported MIME type is
 * checked first, then the file content itself is checked, so a renamed
 * executable cannot be uploaded as a "PDF".
 */
export function uploadReceipt(req, res, next) {
  multerUpload(req, res, async (error) => {
    if (error) return next(error);
    if (!req.file) return next();

    try {
      const handle = await fs.promises.open(req.file.path, 'r');
      const buffer = Buffer.alloc(12);
      await handle.read(buffer, 0, 12, 0);
      await handle.close();
      if (!matchesSignature(buffer, req.file.mimetype)) {
        await deleteReceiptFile(req.file.filename);
        req.file = undefined;
        return next(ApiError.badRequest('The uploaded file content does not match its file type'));
      }
      await storeReceiptFile(req.file); // moves it to Supabase Storage when configured
      next();
    } catch (err) {
      next(err);
    }
  });
}
