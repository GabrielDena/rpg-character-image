import type { User } from '@supabase/supabase-js';

export function useAuth() {
    const user = useState<User | null>('auth-user', () => null);
    const isAuthenticated = computed(() => !!user.value);

    async function signIn(email: string, password: string) {
        const { error } = await getSupabase().auth.signInWithPassword({ email, password });
        if (error) throw error;
    }

    async function signOut() {
        await getSupabase().auth.signOut();
        await navigateTo('/login');
    }

    return { user, isAuthenticated, signIn, signOut };
}
