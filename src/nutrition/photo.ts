// Food-photo estimate client (D8). Photo → downscale on device (512 px JPEG) → `food-photo` Edge Function → items.
// The photo is sent only after one-time consent, never stored by us, and never kept on the phone after the call.
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { getDb } from '../db/client';
import { kvGet, kvSet } from '../db/repos';
import { supabase } from '../sync/supabase';

import type { PhotoItem } from './photoLogic';

export { rescale, type PhotoItem } from './photoLogic';

export type PhotoError = 'sign_in_required' | 'pro_required' | 'daily_limit' | 'not_configured' | 'offline' | 'failed' | 'permission' | 'cancelled';

const CONSENT_KEY = 'photo_ai_consent';
export const hasPhotoConsent = async () => (await kvGet(await getDb(), CONSENT_KEY)) === 'yes';
export const givePhotoConsent = async () => kvSet(await getDb(), CONSENT_KEY, 'yes');

/** Camera or library → a small base64 JPEG. */
export async function takePhoto(from: 'camera' | 'library'): Promise<{ base64: string } | { error: PhotoError }> {
  const perm = from === 'camera' ? await ImagePicker.requestCameraPermissionsAsync() : await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) return { error: 'permission' };
  const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 0.8, allowsEditing: false };
  const res = from === 'camera' ? await ImagePicker.launchCameraAsync(opts) : await ImagePicker.launchImageLibraryAsync(opts);
  if (res.canceled || !res.assets[0]) return { error: 'cancelled' };
  const ref = await ImageManipulator.manipulate(res.assets[0].uri).resize({ width: 512 }).renderAsync();
  const out = await ref.saveAsync({ compress: 0.7, format: SaveFormat.JPEG, base64: true });
  return out.base64 ? { base64: out.base64 } : { error: 'failed' };
}

const STATUS: Record<number, PhotoError> = { 401: 'sign_in_required', 403: 'pro_required', 429: 'daily_limit', 503: 'not_configured' };

export async function estimatePhoto(base64: string): Promise<{ items: PhotoItem[] } | { error: PhotoError }> {
  if (!supabase) return { error: 'not_configured' };
  const { data, error } = await supabase.functions.invoke('food-photo', { method: 'POST', body: { image: base64 } });
  if (error) {
    const status = (error as { context?: { status?: number } }).context?.status;
    if (status && STATUS[status]) return { error: STATUS[status] };
    return { error: status ? 'failed' : 'offline' };
  }
  const items = (data as { items?: PhotoItem[] } | null)?.items;
  return Array.isArray(items) ? { items } : { error: 'failed' };
}

export const PHOTO_ERROR_COPY: Record<PhotoError, string> = {
  sign_in_required: 'Sign in with Apple (Settings) to use photo estimates.',
  pro_required: 'Photo estimates are part of Pro.',
  daily_limit: 'That’s today’s 30 photos. Search or add a custom food instead.',
  not_configured: 'Photo estimates aren’t set up in this build.',
  offline: 'You look offline. Photo estimates need a connection.',
  failed: 'Couldn’t read that photo. Try again in better light, or search instead.',
  permission: 'Allow camera or photo access in iPhone Settings to use this.',
  cancelled: '',
};
