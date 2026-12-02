/**
 * Restores the Supabase session before the first route resolves, keeps `useAuth().user` in sync,
 * and makes every `$fetch` to `/api/*` carry the current access token.
 */
export default defineNuxtPlugin(async () => {
    const supabase = getSupabase();
    const { user } = useAuth();

    const { data } = await supabase.auth.getSession();
    user.value = data.session?.user ?? null;

    supabase.auth.onAuthStateChange((_event, session) => {
        user.value = session?.user ?? null;
    });

    globalThis.$fetch = $fetch.create({
        async onRequest({ request, options }) {
            const url = typeof request === 'string' ? request : request.url;
            if (!url.startsWith('/api/')) return;
            // getSession() refreshes an expired access token for us.
            const { data: current } = await supabase.auth.getSession();
            const token = current.session?.access_token;
            if (token) {
                const headers = new Headers(options.headers);
                headers.set('Authorization', `Bearer ${token}`);
                options.headers = headers;
            }
        },
        async onResponseError({ response }) {
            // Token rejected (revoked user, expired refresh token): drop the session and re-login.
            if (response.status === 401 && user.value) {
                await supabase.auth.signOut();
                await navigateTo('/login');
            }
        },
    }) as typeof $fetch;
});
