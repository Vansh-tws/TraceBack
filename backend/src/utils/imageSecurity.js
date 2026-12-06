import { ApiError } from '../utils/ApiError.js';

export const ALLOWED_IMAGE_MIME_TYPES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
]);

/**
 * Inspects file magic bytes so spoofed extensions or Content-Type headers are rejected.
 */
export function detectImageType(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) {
    return null;
  }

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: 'image/jpeg', extension: 'jpg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return { mimeType: 'image/png', extension: 'png' };
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
    buffer.subarray(8, 12).toString('ascii') === 'WEBP'
  ) {
    return { mimeType: 'image/webp', extension: 'webp' };
  }

  return null;
}

/**
 * Strips APP1 (EXIF/XMP), APP2, APP13, and COM segments from a JPEG buffer.
 */
function stripJpegMetadata(buffer) {
  const chunks = [buffer.subarray(0, 2)];
  let offset = 2;

  while (offset < buffer.length) {
    if (buffer[offset] !== 0xff) {
      chunks.push(buffer.subarray(offset));
      break;
    }

    const marker = buffer[offset + 1];
    // Start of Scan (0xDA) or End of Image (0xD9): copy remainder untouched
    if (marker === 0xda || marker === 0xd9) {
      chunks.push(buffer.subarray(offset));
      break;
    }

    // Standalone markers without length
    if (marker === 0x00 || marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      chunks.push(buffer.subarray(offset, offset + 2));
      offset += 2;
      continue;
    }

    if (offset + 4 > buffer.length) {
      chunks.push(buffer.subarray(offset));
      break;
    }

    const segmentLength = buffer.readUInt16BE(offset + 2);
    const nextOffset = offset + 2 + segmentLength;
    if (segmentLength < 2 || nextOffset > buffer.length) {
      chunks.push(buffer.subarray(offset));
      break;
    }

    const shouldStrip =
      marker === 0xe1 || // EXIF / XMP
      marker === 0xe2 || // ICC / Flashpix
      marker === 0xed || // IPTC / Photoshop
      marker === 0xfe; // Comment

    if (!shouldStrip) {
      chunks.push(buffer.subarray(offset, nextOffset));
    }

    offset = nextOffset;
  }

  return Buffer.concat(chunks);
}

/**
 * Strips EXIF and textual metadata chunks from a PNG buffer.
 */
function stripPngMetadata(buffer) {
  const strippedTypes = new Set(['eXIf', 'tEXt', 'zTXt', 'iTXt', 'tIME']);
  const chunks = [buffer.subarray(0, 8)];
  let offset = 8;

  while (offset + 12 <= buffer.length) {
    const length = buffer.readUInt32BE(offset);
    const type = buffer.subarray(offset + 4, offset + 8).toString('ascii');
    const totalLength = 12 + length;

    if (offset + totalLength > buffer.length) {
      chunks.push(buffer.subarray(offset));
      break;
    }

    if (!strippedTypes.has(type)) {
      chunks.push(buffer.subarray(offset, offset + totalLength));
    }

    offset += totalLength;
    if (type === 'IEND') break;
  }

  return Buffer.concat(chunks);
}

/**
 * Strips EXIF and XMP RIFF chunks from a WebP container.
 */
function stripWebpMetadata(buffer) {
  const strippedChunks = new Set(['EXIF', 'XMP ']);
  const parts = [buffer.subarray(8, 12)]; // "WEBP"
  let offset = 12;

  while (offset + 8 <= buffer.length) {
    const chunkId = buffer.subarray(offset, offset + 4).toString('ascii');
    const chunkSize = buffer.readUInt32LE(offset + 4);
    const paddedSize = chunkSize + (chunkSize % 2);
    const totalLength = 8 + paddedSize;

    if (offset + totalLength > buffer.length) {
      parts.push(buffer.subarray(offset));
      break;
    }

    if (!strippedChunks.has(chunkId)) {
      parts.push(buffer.subarray(offset, offset + totalLength));
    }

    offset += totalLength;
  }

  const body = Buffer.concat(parts);
  const header = Buffer.alloc(8);
  header.write('RIFF', 0, 'ascii');
  header.writeUInt32LE(body.length, 4);
  return Buffer.concat([header, body]);
}

/**
 * Validates uploaded image magic bytes and strips EXIF/GPS/comment metadata.
 */
export function validateAndSanitizeImage(buffer) {
  const detected = detectImageType(buffer);
  if (!detected || !ALLOWED_IMAGE_MIME_TYPES.has(detected.mimeType)) {
    throw new ApiError(400, 'Invalid image file. Only JPEG, PNG, and WebP images are accepted.');
  }

  let sanitizedBuffer = buffer;
  if (detected.mimeType === 'image/jpeg') {
    sanitizedBuffer = stripJpegMetadata(buffer);
  } else if (detected.mimeType === 'image/png') {
    sanitizedBuffer = stripPngMetadata(buffer);
  } else if (detected.mimeType === 'image/webp') {
    sanitizedBuffer = stripWebpMetadata(buffer);
  }

  return {
    buffer: sanitizedBuffer,
    mimeType: detected.mimeType,
    extension: detected.extension,
    byteSize: sanitizedBuffer.length,
    exifStripped: true,
  };
}
