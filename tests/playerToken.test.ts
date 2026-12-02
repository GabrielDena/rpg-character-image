import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { PLAYER_TOKEN_PREFIX, signPlayerToken, verifyPlayerToken } from '../server/utils/playerToken';

beforeAll(() => {
    process.env.SUPABASE_SECRET_KEY = 'test-secret';
});

afterEach(() => {
    vi.useRealTimers();
});

describe('player tokens', () => {
    it('round-trips the room id', () => {
        const token = signPlayerToken('room-1');
        expect(token.startsWith(PLAYER_TOKEN_PREFIX)).toBe(true);
        expect(verifyPlayerToken(token)).toEqual({ roomId: 'room-1' });
    });

    it('rejects a token whose payload was swapped for another room', () => {
        const [, sigA] = signPlayerToken('room-a').slice(PLAYER_TOKEN_PREFIX.length).split('.');
        const [payloadB] = signPlayerToken('room-b').slice(PLAYER_TOKEN_PREFIX.length).split('.');
        expect(verifyPlayerToken(`${PLAYER_TOKEN_PREFIX}${payloadB}.${sigA}`)).toBeNull();
    });

    it('rejects a token signed with a different secret', () => {
        const token = signPlayerToken('room-1');
        process.env.SUPABASE_SECRET_KEY = 'other-secret';
        expect(verifyPlayerToken(token)).toBeNull();
        process.env.SUPABASE_SECRET_KEY = 'test-secret';
    });

    it('rejects expired tokens', () => {
        vi.useFakeTimers();
        const token = signPlayerToken('room-1');
        vi.advanceTimersByTime(13 * 60 * 60 * 1000);
        expect(verifyPlayerToken(token)).toBeNull();
    });

    it('rejects garbage and tokens without the player prefix', () => {
        expect(verifyPlayerToken('eyJhbGciOi.supabase.jwt')).toBeNull();
        expect(verifyPlayerToken(`${PLAYER_TOKEN_PREFIX}nodot`)).toBeNull();
        expect(verifyPlayerToken(`${PLAYER_TOKEN_PREFIX}a.b`)).toBeNull();
    });
});
