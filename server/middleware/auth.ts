/** Anyone may call these without a token. */
const PUBLIC_ROUTES = new Set(['POST /api/player/join']);

/** Nuxt UI serves its icon sets from here; it's static public data and the login/join screens need it. */
const PUBLIC_PREFIXES = ['/api/_nuxt_icon/'];

/** The only routes a player (room token) may call; everything else is DM-only. Handlers still scope the data. */
const PLAYER_ROUTES: Array<[method: string, path: RegExp]> = [
    ['GET', /^\/api\/player\/session$/],
    ['GET', /^\/api\/characters$/],
    ['PATCH', /^\/api\/characters\/[^/]+$/],
    ['POST', /^\/api\/characters\/[^/]+\/avatar$/],
    ['GET', /^\/api\/character-images$/],
    ['POST', /^\/api\/character-images$/],
    ['DELETE', /^\/api\/character-images\/[^/]+$/],
    ['PATCH', /^\/api\/character-images\/[^/]+\/set-default$/],
    ['GET', /^\/api\/character-items$/],
];

/** Every API route requires a signed-in DM or a player in an open room. The websocket and static assets stay open. */
export default defineEventHandler(async (event) => {
    if (!event.path.startsWith('/api/')) return;

    const path = event.path.split('?')[0]!.replace(/\/+$/, '');
    if (PUBLIC_ROUTES.has(`${event.method} ${path}`) || PUBLIC_PREFIXES.some((p) => path.startsWith(p))) return;

    const auth = await resolveAuth(event);
    if (auth.role === 'player' && !PLAYER_ROUTES.some(([m, re]) => m === event.method && re.test(path))) {
        throw createError({ statusCode: 403, message: 'Forbidden' });
    }
    event.context.auth = auth;
});
