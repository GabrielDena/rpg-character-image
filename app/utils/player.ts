const PLAYER_TOKEN_KEY = 'player_token';

/** Player (room) pages live under /join and use their own token instead of a Supabase login. */
export function isPlayerPath(path: string) {
    return path === '/join' || path.startsWith('/join/');
}

export const getPlayerToken = () => localStorage.getItem(PLAYER_TOKEN_KEY);
export const setPlayerToken = (token: string) => localStorage.setItem(PLAYER_TOKEN_KEY, token);
export const clearPlayerToken = () => localStorage.removeItem(PLAYER_TOKEN_KEY);
