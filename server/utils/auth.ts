import type { H3Event } from 'h3';
import type { User } from '@supabase/supabase-js';
import { and, eq, isNull } from 'drizzle-orm';
import { adventures, characters, rooms, useDb } from '../db';

export type AuthContext =
    | { role: 'dm'; user: User }
    | { role: 'player'; roomId: string; adventureId: string; systemId: string };

declare module 'h3' {
    interface H3EventContext {
        auth?: AuthContext;
    }
}

const CACHE_TTL_MS = 30 * 1000;
const tokenCache = new Map<string, { user: User; expiresAt: number }>();

function bearerToken(event: H3Event): string | null {
    const header = getRequestHeader(event, 'authorization');
    const match = header?.match(/^Bearer\s+(.+)$/i);
    return match?.[1] ?? null;
}

const unauthorized = () => createError({ statusCode: 401, message: 'Unauthorized' });

/** Verifies a Supabase access token (the DM). Results are cached briefly to avoid a round-trip per request. */
async function verifyDmToken(token: string): Promise<User> {
    const now = Date.now();
    const cached = tokenCache.get(token);
    if (cached && cached.expiresAt > now) return cached.user;

    const { data, error } = await supabaseAdmin().auth.getUser(token);
    if (error || !data.user) {
        tokenCache.delete(token);
        throw unauthorized();
    }

    // Opportunistic cleanup so the map can't grow without bound.
    if (tokenCache.size > 100) {
        for (const [key, entry] of tokenCache) if (entry.expiresAt <= now) tokenCache.delete(key);
    }
    tokenCache.set(token, { user: data.user, expiresAt: now + CACHE_TTL_MS });
    return data.user;
}

/** A player token is only good while its room is still open. */
async function verifyPlayerRoom(token: string): Promise<AuthContext> {
    const claims = verifyPlayerToken(token);
    if (!claims) throw unauthorized();

    const rows = await useDb()
        .select({ roomId: rooms.id, adventureId: rooms.adventureId, systemId: adventures.systemId })
        .from(rooms)
        .innerJoin(adventures, eq(adventures.id, rooms.adventureId))
        .where(and(eq(rooms.id, claims.roomId), isNull(rooms.closedAt), isNull(adventures.deletedAt)));
    const row = rows[0];
    if (!row) throw unauthorized();
    return { role: 'player', ...row };
}

/** Works out who is calling from the Authorization header: the DM (Supabase) or a player (room token). */
export async function resolveAuth(event: H3Event): Promise<AuthContext> {
    const token = bearerToken(event);
    if (!token) throw unauthorized();
    if (token.startsWith(PLAYER_TOKEN_PREFIX)) return verifyPlayerRoom(token);
    return { role: 'dm', user: await verifyDmToken(token) };
}

/**
 * Guards a character-scoped route that players may also call. The DM can touch any character;
 * a player only the PCs of the adventure their room belongs to.
 */
export async function assertCharacterAccess(event: H3Event, characterId: string): Promise<void> {
    const auth = event.context.auth;
    if (auth?.role === 'dm') return;
    if (auth?.role !== 'player') throw unauthorized();

    const rows = await useDb()
        .select({ id: characters.id })
        .from(characters)
        .where(
            and(
                eq(characters.id, characterId),
                eq(characters.adventureId, auth.adventureId),
                eq(characters.type, 'pc'),
                isNull(characters.deletedAt)
            )
        );
    if (!rows.length) throw createError({ statusCode: 404, message: 'Character not found' });
}
