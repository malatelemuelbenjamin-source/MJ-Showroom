import { getDownloadURL, ref, uploadBytesResumable, deleteObject } from 'firebase/storage';
import { storage } from '../firebase/config';

const ALLOWED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
const MAX_FILE_BYTES = 5 * 1024 * 1024; // 5 MB

export interface UploadResult {
  url: string;
  path: string;
}

export function validateImageFile(file: File): string | null {
  if (!ALLOWED_IMAGE_TYPES.includes(file.type)) {
    return 'Unsupported file format. Please upload JPEG, PNG, WebP, or GIF images only.';
  }
  if (file.size > MAX_FILE_BYTES) {
    return 'File exceeds the 5 MB upload limit. Please compress or resize your image.';
  }
  return null;
}

export async function uploadImageToStorage(params: {
  file: File;
  folder: 'products' | 'services' | 'portfolio' | 'branding' | 'customer-references';
  userId?: string;
  onProgress?: (percent: number) => void;
}): Promise<UploadResult> {
  const validationError = validateImageFile(params.file);
  if (validationError) {
    throw new Error(validationError);
  }

  const safeName = params.file.name
    .toLowerCase()
    .replace(/[^a-z0-9.\-_]/g, '_')
    .slice(0, 60);
  const uniqueName = `${Date.now()}_${safeName}`;

  const storagePath =
    params.folder === 'customer-references' && params.userId
      ? `customer-uploads/${params.userId}/${uniqueName}`
      : `public/${params.folder}/${uniqueName}`;

  const storageRef = ref(storage, storagePath);

  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(storageRef, params.file, {
      contentType: params.file.type,
    });

    task.on(
      'state_changed',
      (snapshot) => {
        const pct = Math.round((snapshot.bytesTransferred / snapshot.totalBytes) * 100);
        params.onProgress?.(pct);
      },
      (err) => {
        reject(
          new Error(
            err.code === 'storage/unauthorized'
              ? 'Firebase Storage rules are not yet deployed for this bucket. You may paste a hosted image URL or deploy storage.rules in Firebase Console.'
              : `Upload failed: ${err.message}`
          )
        );
      },
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve({ url, path: storagePath });
        } catch (err) {
          reject(err);
        }
      }
    );
  });
}

export async function removeStorageAsset(storagePath: string): Promise<void> {
  if (!storagePath) return;
  const assetRef = ref(storage, storagePath);
  await deleteObject(assetRef);
}
