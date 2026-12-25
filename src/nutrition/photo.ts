// Food-photo estimate client (D8). Up to 3 photos → downscale on device (1024 px JPEG: enough detail for portion
// size and labels, still small) → `food-photo` Edge Function → items (v2: ranges, per-100 g, USDA check, alternatives).
// The photo is sent only after one-time consent, never stored by us, and never kept on the phone after the call.
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';
import { getDb } from '../db/client';
import { kvGet, kvSet } from '../db/repos';
import { supabase } from '../sync/supabase';

import { readEstimate, type PhotoEstimate } from './photoLogic';

export { rescale, type PhotoEstimate, type PhotoItem } from './photoLogic';

/** Angles of one meal per estimate (the server's limit too). */
export const MAX_PHOTOS = 3;

export type PhotoError = 'sign_in_required' | 'pro_required' | 'daily_limit' | 'not_configured' | 'offline' | 'failed' | 'permission' | 'cancelled' | 'bad_request';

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
  const { width = 1024, height = 1024 } = res.assets[0];
  // Longest side 1024 px (never upscaled).
  const resize = width >= height ? { width: Math.min(1024, width) } : { height: Math.min(1024, height) };
  const ref = await ImageManipulator.manipulate(res.assets[0].uri).resize(resize).renderAsync();
  const out = await ref.saveAsync({ compress: 0.72, format: SaveFormat.JPEG, base64: true });
  return out.base64 ? { base64: out.base64 } : { error: 'failed' };
}

const STATUS: Record<number, PhotoError> = { 400: 'bad_request', 401: 'sign_in_required', 403: 'pro_required', 429: 'daily_limit', 503: 'not_configured' };

/**
 * `photos`: up to 3 angles of one meal, or none for a text-only estimate (FormX). `hint`: the athlete's description
 * ("chicken burrito, no cheese"); required without a photo. The server tidies and caps it.
 */
export async function estimatePhoto(photos: readonly string[], hint = ''): Promise<PhotoEstimate | { error: PhotoError }> {
  if (!supabase) return { error: 'not_configured' };
  const list = photos.slice(0, MAX_PHOTOS);
  // One photo goes as v1 `image` too, so an older server still answers.
  const { data, error } = await supabase.functions.invoke('food-photo', {
    method: 'POST', body: { ...(list.length ? { images: list, image: list[0] } : {}), ...(hint.trim() ? { hint: hint.trim() } : {}) },
  });
  if (error) {
    const status = (error as { context?: { status?: number } }).context?.status;
    if (status && STATUS[status]) return { error: STATUS[status] };
    return { error: status ? 'failed' : 'offline' };
  }
  return readEstimate(data) ?? { error: 'failed' };
}

export const PHOTO_ERROR_COPY: Record<PhotoError, string> = {
  sign_in_required: 'Sign in with Apple (Settings) to use photo estimates.',
  pro_required: 'Photo estimates are part of Pro.',
  daily_limit: 'That’s today’s 30 estimates. Search or add a custom food instead.',
  not_configured: 'Photo estimates aren’t set up in this build.',
  offline: 'You look offline. Photo estimates need a connection.',
  failed: 'Couldn’t read that photo. Try again in better light, or search instead.',
  permission: 'Allow camera or photo access in iPhone Settings to use this.',
  cancelled: '',
  // A text-only estimate on a server that hasn't been updated yet (it only takes photos).
  bad_request: 'Add a photo — describing food without one isn’t available yet.',
};

/** Error text. In a test build Pro is unlocked only in the app; the server still checks a real subscription. */
export function photoErrorCopy(e: PhotoError, testBuild: boolean): string {
  if (e === 'pro_required' && testBuild) {
    return 'Test builds unlock Pro in the app, but photo estimates check a real subscription on the server. Your account needs to be on the tester list.';
  }
  return PHOTO_ERROR_COPY[e];
}
