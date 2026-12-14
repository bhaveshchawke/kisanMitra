import { v2 as cloudinary } from 'cloudinary';

/**
 * Configure Cloudinary client if credentials are available.
 * @returns {boolean} True when configured.
 */
export function configureCloudinary() {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } = process.env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    return false;
  }

  cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
  });
  return true;
}

/**
 * Upload an image buffer to Cloudinary under the krishimitra_cases folder.
 * @param {Buffer} buffer
 * @param {string} publicIdPrefix
 * @returns {Promise<string|null>} Secure HTTPS URL or null if Cloudinary is unconfigured.
 */
export async function uploadImageBuffer(buffer, publicIdPrefix = 'crop_case') {
  if (!configureCloudinary()) {
    return null;
  }

  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: 'krishimitra_cases',
        public_id: `${publicIdPrefix}_${Date.now()}`,
        resource_type: 'image',
      },
      (error, result) => {
        if (error) return reject(error);
        return resolve(result?.secure_url || null);
      }
    );
    stream.end(buffer);
  });
}
