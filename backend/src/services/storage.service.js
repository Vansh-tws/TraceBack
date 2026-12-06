import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { v2 as cloudinary } from 'cloudinary';
import jwt from 'jsonwebtoken';
import { env } from '../config/env.js';

const PRIVATE_UPLOADS_DIR = path.resolve(process.cwd(), 'private_uploads');

if (env.isCloudinaryConfigured) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
    secure: true,
  });
}

/**
 * Uploads an EXIF-stripped image buffer to Cloudinary (`type: authenticated`)
 * or to the private local vault outside static serving when Cloudinary is unconfigured.
 */
export async function storeRestrictedImage({ buffer, extension, targetType }) {
  const assetUuid = crypto.randomUUID();

  if (env.isCloudinaryConfigured) {
    const publicId = `traceback/restricted/${targetType.toLowerCase()}/${assetUuid}`;
    const uploaded = await new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          public_id: publicId,
          type: 'authenticated',
          access_mode: 'authenticated',
          resource_type: 'image',
          overwrite: false,
          unique_filename: false,
        },
        (err, result) => {
          if (err) return reject(err);
          return resolve(result);
        }
      );
      stream.end(buffer);
    });

    return {
      storageProvider: 'CLOUDINARY',
      assetKey: uploaded.public_id,
    };
  }

  await fs.mkdir(PRIVATE_UPLOADS_DIR, { recursive: true });
  const filename = `${assetUuid}.${extension}`;
  const fullPath = path.join(PRIVATE_UPLOADS_DIR, filename);
  await fs.writeFile(fullPath, buffer);

  return {
    storageProvider: 'PRIVATE_LOCAL',
    assetKey: filename,
  };
}

/**
 * Issues a short-lived signed delivery reference for an authorized user only.
 * Never returns an unsigned public Cloudinary URL.
 */
export function buildSignedImageAccess(imageRecord) {
  const ttlSeconds = 120;
  const expiresAtEpoch = Math.floor(Date.now() / 1000) + ttlSeconds;

  if (imageRecord.storageProvider === 'CLOUDINARY' && env.isCloudinaryConfigured) {
    const url = cloudinary.url(imageRecord.assetKey, {
      type: 'authenticated',
      resource_type: 'image',
      sign_url: true,
      secure: true,
      expires_at: expiresAtEpoch,
    });
    return {
      deliveryMode: 'CLOUDINARY_SIGNED',
      url,
      expiresInSeconds: ttlSeconds,
    };
  }

  const fileToken = jwt.sign(
    {
      imageId: imageRecord.id,
      assetKey: imageRecord.assetKey,
      type: 'image_access',
    },
    env.JWT_ACCESS_SECRET,
    { expiresIn: ttlSeconds }
  );

  return {
    deliveryMode: 'BACKEND_SIGNED_STREAM',
    url: `/api/v1/images/${imageRecord.id}/file?token=${encodeURIComponent(fileToken)}`,
    expiresInSeconds: ttlSeconds,
  };
}

/**
 * Verifies a short-lived signed image stream token.
 */
export function verifySignedImageToken(token, expectedImageId) {
  const payload = jwt.verify(token, env.JWT_ACCESS_SECRET);
  if (payload.type !== 'image_access' || payload.imageId !== expectedImageId) {
    throw new Error('Invalid image access token');
  }
  return payload;
}

/**
 * Reads bytes safely from the private local vault.
 */
export async function readPrivateLocalImage(assetKey) {
  if (!/^[a-f0-9-]+\.(jpg|png|webp)$/i.test(assetKey)) {
    throw new Error('Invalid asset key');
  }
  const safeName = path.basename(assetKey);
  return fs.readFile(path.join(PRIVATE_UPLOADS_DIR, safeName));
}

/**
 * Deletes an image asset from Cloudinary or the private local vault.
 */
export async function deleteStoredImage(imageRecord) {
  if (imageRecord.storageProvider === 'CLOUDINARY' && env.isCloudinaryConfigured) {
    await cloudinary.uploader.destroy(imageRecord.assetKey, {
      type: 'authenticated',
      resource_type: 'image',
    });
    return;
  }

  if (imageRecord.storageProvider === 'PRIVATE_LOCAL') {
    if (!/^[a-f0-9-]+\.(jpg|png|webp)$/i.test(imageRecord.assetKey)) return;
    await fs.unlink(path.join(PRIVATE_UPLOADS_DIR, path.basename(imageRecord.assetKey))).catch(() => {});
  }
}
