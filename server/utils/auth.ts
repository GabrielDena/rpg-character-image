import type { H3Event } from 'h3';
import type { User } from '@supabase/supabase-js';

const CACHE_TTL_MS = 30 * 1000;
const tokenCache = new Map<string, { user: User; expiresAt: number }>();

function bearerToken(event: H3Event): string | null {
    const header = getRequestHeader(event, 'authorization');
    const match = header?.match(/^Bearer\s+(.+)$/i);
    return match?.[1] ?? null;
}

/**
 * Resolves the Supabase user for the request's `Authorization: Bearer <access token>` header,
 * or throws 401. Verified results are cached briefly so a burst of requests (e.g. the display
 * page refetching on every socket message) doesn't each round-trip to Supabase.
 */
export async function requireUser(event: H3Event): Promise<User> {
    const token = bearerToken(event);
    if (!token) throw createError({ statusCode: 401, message: 'Unauthorized' });

    const now = Date.now();
    const cached = tokenCache.get(token);
    if (cached && cached.expiresAt > now) return cached.user;

    const { data, error } = await supabaseAdmin().auth.getUser(token);
    if (error || !data.user) {
        tokenCache.delete(token);
        throw createError({ statusCode: 401, message: 'Unauthorized' });
    }

    // Opportunistic cleanup so the map can't grow without bound.
    if (tokenCache.size > 100) {
        for (const [key, entry] of tokenCache) if (entry.expiresAt <= now) tokenCache.delete(key);
    }
    tokenCache.set(token, { user: data.user, expiresAt: now + CACHE_TTL_MS });
    return data.user;
}
