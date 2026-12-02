import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let client: SupabaseClient | null = null;

/** Browser-side Supabase client (anon key). Only used for auth; data goes through our API. */
export function getSupabase(): SupabaseClient {
    if (!client) {
        const { supabaseUrl, supabaseKey } = useRuntimeConfig().public;
        if (!supabaseUrl || !supabaseKey) {
            throw new Error('Supabase URL/key are not configured (SUPABASE_URL / SUPABASE_KEY)');
        }
        client = createClient(supabaseUrl, supabaseKey);
    }
    return client;
}
