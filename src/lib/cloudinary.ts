export type CloudinaryFolder = 'receipts' | 'avatars' | 'qr_codes' | 'branding';

export async function uploadToCloudinary(
  file: File,
  _folder?: CloudinaryFolder,
): Promise<string> {
  const allowedTypes = new Set([
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/svg+xml',
  ]);
  const ext = file.name.split('.').pop()?.toLowerCase() || '';
  const allowedExts = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'svg']);

  if (
    (file.type && !allowedTypes.has(file.type.toLowerCase())) ||
    (!file.type && !allowedExts.has(ext))
  ) {
    throw new Error('Please upload a valid image file (JPG, PNG, WEBP, GIF, or SVG).');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Image must be 5 MB or smaller.');
  }

  const cloudName = (import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || '').trim();
  if (!cloudName) {
    throw new Error(
      'Cloudinary is not configured yet. Please set VITE_CLOUDINARY_CLOUD_NAME in your environment variables.',
    );
  }

  const uploadPreset =
    (import.meta.env.VITE_CLOUDINARY_UPLOAD_PRESET || 'swiftbank').trim() || 'swiftbank';

  const formData = new FormData();
  formData.append('file', file);
  formData.append('upload_preset', uploadPreset);

  const uploadRes = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(cloudName)}/image/upload`,
    {
      method: 'POST',
      body: formData,
    },
  );

  let uploadData: { secure_url?: string; error?: { message?: string } } | null = null;
  try {
    uploadData = (await uploadRes.json()) as {
      secure_url?: string;
      error?: { message?: string };
    };
  } catch {
    // Ignore non-JSON error responses
  }

  if (!uploadRes.ok || !uploadData?.secure_url) {
    throw new Error(
      uploadData?.error?.message ||
        'Image upload failed. Please check your Cloudinary cloud name and unsigned upload preset.',
    );
  }

  return String(uploadData.secure_url);
}
