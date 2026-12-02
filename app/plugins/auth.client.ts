/**
 * Restores the Supabase session before the first route resolves, keeps `useAuth().user` in sync,
 * and makes every `$fetch` to `/api/*` carry the right token (DM login, or a player's room token on /join).
 */
export default defineNuxtPlugin(async () => {
    const supabase = getSupabase();
    const { user } = useAuth();
    const player = usePlayer();

    const { data } = await supabase.auth.getSession();
    user.value = data.session?.user ?? null;

    supabase.auth.onAuthStateChange((_event, session) => {
        user.value = session?.user ?? null;
    });

    globalThis.$fetch = $fetch.create({
        async onRequest({ request, options }) {
            const url = typeof request === 'string' ? request : request.url;
            if (!url.startsWith('/api/')) return;
            // Player pages (/join) authenticate with their room token; everything else is the DM's Supabase login.
            // getSession() refreshes an expired access token for us.
            const token = isPlayerPath(location.pathname)
                ? getPlayerToken()
                : (await supabase.auth.getSession()).data.session?.access_token;
            if (token) {
                const headers = new Headers(options.headers);
                headers.set('Authorization', `Bearer ${token}`);
                options.headers = headers;
            }
        },
        async onResponseError({ request, response }) {
            if (response.status !== 401) return;
            const url = typeof request === 'string' ? request : request.url;
            if (isPlayerPath(location.pathname)) {
                // Room closed or token expired: back to the code screen. (Joining itself never returns 401.)
                if (getPlayerToken() && url.startsWith('/api/')) {
                    player.leave();
                    await navigateTo('/join');
                }
            } else if (user.value) {
                // Token rejected (revoked user, expired refresh token): drop the session and re-login.
                await supabase.auth.signOut();
                await navigateTo('/login');
            }
        },
    }) as typeof $fetch;
});
