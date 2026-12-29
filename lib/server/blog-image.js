const maxImageBytes = 3 * 1024 * 1024;
const imageTypes = {
  'image/jpeg': {
    extension: 'jpg',
    matches: bytes => bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  },
  'image/png': {
    extension: 'png',
    matches: bytes => bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  },
  'image/gif': {
    extension: 'gif',
    matches: bytes => bytes.subarray(0, 6).toString('ascii') === 'GIF87a' ||
      bytes.subarray(0, 6).toString('ascii') === 'GIF89a'
  },
  'image/webp': {
    extension: 'webp',
    matches: bytes => bytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
      bytes.subarray(8, 12).toString('ascii') === 'WEBP'
  }
};

export function decodeBlogImage(data) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Please select an image to upload.');
  }
  const type = imageTypes[data.contentType];
  if (!type) throw new Error('Upload a JPEG, PNG, GIF, or WebP image.');
  if (typeof data.base64 !== 'string' || data.base64.length === 0 ||
      data.base64.length > Math.ceil(maxImageBytes / 3) * 4 ||
      !/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/.test(data.base64)) {
    throw new Error('The image data is invalid or too large.');
  }

  const buffer = Buffer.from(data.base64, 'base64');
  if (buffer.length === 0 || buffer.length > maxImageBytes ||
      buffer.toString('base64') !== data.base64 || !type.matches(buffer)) {
    throw new Error('The uploaded file does not match a supported image format or exceeds 3 MB.');
  }

  return {buffer, contentType: data.contentType, extension: type.extension};
}
