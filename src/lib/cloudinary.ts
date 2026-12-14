import { auth } from './firebase';

export type CloudinaryFolder = 'receipts' | 'avatars' | 'qr_codes' | 'branding';

export async function uploadToCloudinary(file: File, folder: CloudinaryFolder): Promise<string> {
  const allowedTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/svg+xml'];
  if (!allowedTypes.includes(file.type)) {
    throw new Error('Please upload a valid image file (JPG, PNG, WEBP, GIF, or SVG).');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Image must be 5 MB or smaller.');
  }

  const currentUser = auth.currentUser;
  if (!currentUser) {
    throw new Error('You must be signed in to upload images.');
  }

  const token = await currentUser.getIdToken();
  const apiBase = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/+$/, '');
  const sigRes = await fetch(`${apiBase}/api/cloudinary/signature`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({ folder }),
  });

  const contentType = sigRes.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error(
      'Image upload requires the backend server (/api/cloudinary/signature). On static GitHub Pages, configure VITE_API_BASE_URL or use Vercel.',
    );
  }

  const sigData = await sigRes.json();
  if (!sigRes.ok || !sigData.configured) {
    throw new Error(
      sigData.error || 'Cloudinary upload service is not configured yet. Please check Secrets.',
    );
  }

  const formData = new FormData();
  formData.append('file', file);
  formData.append('api_key', sigData.apiKey);
  formData.append('timestamp', String(sigData.timestamp));
  formData.append('signature', sigData.signature);
  formData.append('folder', sigData.folder);

  const uploadRes = await fetch(
    `https://api.cloudinary.com/v1_1/${encodeURIComponent(sigData.cloudName)}/image/upload`,
    {
      method: 'POST',
      body: formData,
    },
  );

  const uploadData = await uploadRes.json();
  if (!uploadRes.ok || !uploadData.secure_url) {
    throw new Error(uploadData?.error?.message || 'Image upload failed. Please try again.');
  }

  return String(uploadData.secure_url);
}
