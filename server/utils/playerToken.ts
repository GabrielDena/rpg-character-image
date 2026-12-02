import { createHmac, timingSafeEqual } from 'node:crypto';

export const PLAYER_TOKEN_PREFIX = 'rp.';
const TTL_MS = 12 * 60 * 60 * 1000;

/** Key derived from the server-only Supabase secret, so no extra env var is needed. */
function signingKey() {
    const secret = process.env.SUPABASE_SECRET_KEY;
    if (!secret) throw new Error('SUPABASE_SECRET_KEY not set');
    return createHmac('sha256', secret).update('room-player-token-v1').digest();
}

function sign(payload: string) {
    return createHmac('sha256', signingKey()).update(payload).digest('base64url');
}

/** Stateless token for a player who joined a room. Closing the room invalidates it (checked server-side). */
export function signPlayerToken(roomId: string): string {
    const payload = Buffer.from(JSON.stringify({ r: roomId, e: Date.now() + TTL_MS })).toString('base64url');
    return `${PLAYER_TOKEN_PREFIX}${payload}.${sign(payload)}`;
}

export function verifyPlayerToken(token: string): { roomId: string } | null {
    if (!token.startsWith(PLAYER_TOKEN_PREFIX)) return null;
    const [payload, signature] = token.slice(PLAYER_TOKEN_PREFIX.length).split('.');
    if (!payload || !signature) return null;

    const expected = Buffer.from(sign(payload));
    const actual = Buffer.from(signature);
    if (expected.length !== actual.length || !timingSafeEqual(expected, actual)) return null;

    try {
        const { r, e } = JSON.parse(Buffer.from(payload, 'base64url').toString()) as { r?: unknown; e?: unknown };
        if (typeof r !== 'string' || typeof e !== 'number' || e < Date.now()) return null;
        return { roomId: r };
    } catch {
        return null;
    }
}
