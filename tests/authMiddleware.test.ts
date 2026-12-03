import { beforeEach, describe, expect, it, vi } from 'vitest';

type Auth = { role: 'dm' } | { role: 'player'; roomId: string; adventureId: string; systemId: string };
const resolveAuth = vi.fn<() => Promise<Auth>>();
vi.stubGlobal('defineEventHandler', (fn: unknown) => fn);
vi.stubGlobal('resolveAuth', resolveAuth);
vi.stubGlobal('createError', (o: { statusCode: number; message: string }) => Object.assign(new Error(o.message), o));

const { default: middleware } = (await import('../server/middleware/auth')) as unknown as {
    default: (event: { path: string; method: string; context: Record<string, unknown> }) => Promise<void>;
};

const player: Auth = { role: 'player', roomId: 'r', adventureId: 'a', systemId: 's' };
const call = (method: string, path: string) => {
    const event = { method, path, context: {} as Record<string, unknown> };
    return middleware(event).then(() => event);
};

beforeEach(() => {
    resolveAuth.mockReset();
});

describe('auth middleware', () => {
    it('leaves non-API paths and public routes alone', async () => {
        await call('GET', '/display');
        await call('POST', '/api/player/join');
        await call('GET', '/api/_nuxt_icon/heroicons.json');
        expect(resolveAuth).not.toHaveBeenCalled();
    });

    it('requires auth everywhere else and stores it on the context', async () => {
        resolveAuth.mockResolvedValue({ role: 'dm' });
        const event = await call('DELETE', '/api/backgrounds/123');
        expect(event.context.auth).toEqual({ role: 'dm' });
    });

    it('lets a player call the allowlisted routes, with a query string or trailing slash', async () => {
        resolveAuth.mockResolvedValue(player);
        for (const [m, p] of [
            ['GET', '/api/player/session'],
            ['GET', '/api/characters?adventureId=x'],
            ['PATCH', '/api/characters/abc/'],
            ['POST', '/api/characters/abc/avatar'],
            ['GET', '/api/character-images?characterId=abc'],
            ['POST', '/api/character-images'],
            ['DELETE', '/api/character-images/img'],
            ['PATCH', '/api/character-images/img/set-default'],
            ['GET', '/api/character-items?characterId=abc'],
        ]) {
            await expect(call(m!, p!)).resolves.toBeDefined();
        }
    });

    it('blocks a player from everything else', async () => {
        resolveAuth.mockResolvedValue(player);
        for (const [m, p] of [
            ['DELETE', '/api/characters/abc'],
            ['POST', '/api/characters'],
            ['PATCH', '/api/display-state'],
            ['GET', '/api/display-state'],
            ['POST', '/api/rooms'],
            ['POST', '/api/character-items'],
            ['PATCH', '/api/character-items/abc'],
            ['DELETE', '/api/character-items/abc'],
            ['GET', '/api/characters/abc/avatar/extra'],
        ]) {
            await expect(call(m!, p!)).rejects.toMatchObject({ statusCode: 403 });
        }
    });

    it('passes on an auth failure', async () => {
        resolveAuth.mockImplementation(async () => {
            throw Object.assign(new Error('Unauthorized'), { statusCode: 401 });
        });
        await expect(call('GET', '/api/systems')).rejects.toMatchObject({ statusCode: 401 });
    });
});
