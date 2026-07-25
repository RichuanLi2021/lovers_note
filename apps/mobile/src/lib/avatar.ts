import * as ImagePicker from 'expo-image-picker';

import { supabase } from '@/lib/supabase';
import { uriToArrayBuffer } from '@/lib/storage';

export type PickedImage = { uri: string; mimeType?: string; base64?: string | null };

/** Open the library for a square profile photo. Null when cancelled. */
export async function pickAvatar(): Promise<PickedImage | null> {
  const picked = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ['images'],
    quality: 0.7,
    allowsEditing: true,
    aspect: [1, 1],
    base64: true,
  });
  if (picked.canceled) return null;
  const asset = picked.assets[0];
  return { uri: asset.uri, mimeType: asset.mimeType ?? undefined, base64: asset.base64 };
}

/** Upload a picked photo to the public avatars bucket and save it on the profile. */
export async function uploadAvatarFromUri(userId: string, image: PickedImage): Promise<string> {
  const arrayBuffer = await uriToArrayBuffer(image.uri, image.base64);
  const ext = (image.mimeType?.split('/')[1] ?? 'jpg').replace('jpeg', 'jpg');
  const path = `${userId}/avatar-${Date.now()}.${ext}`;

  const { error } = await supabase.storage
    .from('avatars')
    .upload(path, arrayBuffer, { contentType: image.mimeType ?? 'image/jpeg', upsert: true });
  if (error) throw error;

  const { data } = supabase.storage.from('avatars').getPublicUrl(path);
  const { error: updateError } = await supabase
    .from('users')
    .update({ avatar_url: data.publicUrl })
    .eq('id', userId);
  if (updateError) throw updateError;
  return data.publicUrl;
}

/** Pick + upload in one step (used from the Me screen). */
export async function pickAndUploadAvatar(userId: string): Promise<string | 'cancelled'> {
  const image = await pickAvatar();
  if (!image) return 'cancelled';
  return uploadAvatarFromUri(userId, image);
}
