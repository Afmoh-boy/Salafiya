import { createClient, SupabaseClient, RealtimeChannel } from '@supabase/supabase-js';

export const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || 'https://bbusggxjbvxfmsldcwno.supabase.co';

export const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_DEFAULT_KEY ||
  import.meta.env.VITE_SUPABASE_ANON_KEY ||
  'sb_publishable_jiSx_mR09YcxdySamx_RMQ_lisds-FT';

export const SCHOOL_ASSETS_BUCKET = 'school-assets';

export const supabase: SupabaseClient = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storageKey: 'salafiya_supabase_auth',
  },
  realtime: {
    params: {
      eventsPerSecond: 10,
    },
  },
});

export interface SupabaseUserProfile {
  id: string;
  email: string;
  full_name: string;
  role: 'super_admin' | 'school_admin' | 'staff' | 'student';
  school_id: string;
  linked_identifier: string | null;
  created_at?: string;
  updated_at?: string;
}

export const toSafeId = (id: string): string => {
  if (!id) return id;
  return id.replace(/\//g, '_');
};

export async function testSupabaseConnection(): Promise<{
  ok: boolean;
  schemaReady: boolean;
  message: string;
}> {
  try {
    const { error } = await supabase.rpc('rpc_get_public_schools');
    if (!error) {
      return { ok: true, schemaReady: true, message: 'Connected to Supabase PostgreSQL & Auth.' };
    }
    const msg = error.message || '';
    if (error.code === 'PGRST202' || error.code === 'PGRST205' || msg.includes('Could not find')) {
      return {
        ok: true,
        schemaReady: false,
        message: 'Connected to Supabase, but database schema has not been applied yet.',
      };
    }
    return { ok: true, schemaReady: false, message: msg || 'Connected to Supabase.' };
  } catch (err) {
    return {
      ok: false,
      schemaReady: false,
      message: err instanceof Error ? err.message : 'Unable to reach Supabase.',
    };
  }
}

export function subscribeToTableChanges(
  channelName: string,
  tables: string[],
  onChange: () => void
): RealtimeChannel {
  let channel = supabase.channel(channelName);
  for (const table of tables) {
    channel = channel.on(
      'postgres_changes',
      { event: '*', schema: 'public', table },
      () => {
        onChange();
      }
    );
  }
  channel.subscribe();
  return channel;
}

const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB

export async function uploadSchoolCrestImage(
  schoolCode: string,
  file: File
): Promise<{ publicUrl: string; path: string }> {
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('Only PNG, JPEG, or WEBP image files are allowed.');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Image size must be 2 MB or less.');
  }

  const ext = file.type === 'image/png' ? 'png' : file.type === 'image/webp' ? 'webp' : 'jpg';
  const safeFolder = (schoolCode || 'SCHOOL')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '') || 'SCHOOL';
  const filePath = `${safeFolder}/crest-${Date.now()}.${ext}`;

  const { error: uploadError } = await supabase.storage
    .from(SCHOOL_ASSETS_BUCKET)
    .upload(filePath, file, {
      cacheControl: '3600',
      upsert: true,
      contentType: file.type,
    });

  if (uploadError) {
    throw new Error(uploadError.message || 'Failed to upload school crest to Supabase Storage.');
  }

  const { data } = supabase.storage.from(SCHOOL_ASSETS_BUCKET).getPublicUrl(filePath);
  if (!data?.publicUrl) {
    throw new Error('Could not resolve public URL for uploaded crest.');
  }

  return { publicUrl: data.publicUrl, path: filePath };
}
