import { v2 as cloudinary } from 'cloudinary';
import { env } from '../../config/env.js';

export interface StoredImage {
  secureUrl: string;
  publicId: string;
  width: number;
  height: number;
}
export interface ImageStorage {
  upload(
    buffer: Buffer,
    options: { folder: string; filename: string },
  ): Promise<StoredImage>;
  remove(publicId: string): Promise<void>;
}
if (
  env.CLOUDINARY_CLOUD_NAME &&
  env.CLOUDINARY_API_KEY &&
  env.CLOUDINARY_API_SECRET
)
  cloudinary.config({ cloud_name: env.CLOUDINARY_CLOUD_NAME, api_key: env.CLOUDINARY_API_KEY, api_secret: env.CLOUDINARY_API_SECRET, secure: true });

export const cloudinaryStorage: ImageStorage = {
  upload: (buffer, options) =>
    new Promise((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: options.folder,
          public_id: options.filename,
          overwrite: false,
          resource_type: 'image',
          transformation: [{ quality: 'auto', fetch_format: 'auto' }],
        },
        (error, result) => {
          if (error || !result)
            return reject(error ?? new Error('Cloudinary upload failed'));
          resolve({
            secureUrl: result.secure_url,
            publicId: result.public_id,
            width: result.width,
            height: result.height,
          });
        },
      );
      stream.end(buffer);
    }),
  remove: async (publicId) => {
    const result = await cloudinary.uploader.destroy(publicId, {
      resource_type: 'image',
    });
    if (!['ok', 'not found'].includes(result.result))
      throw new Error('Cloudinary deletion failed');
  },
};
let activeStorage: ImageStorage = cloudinaryStorage;
export const getImageStorage = () => activeStorage;
export const setImageStorageForTests = (storage: ImageStorage) => {
  activeStorage = storage;
};
