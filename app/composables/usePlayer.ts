export interface PlayerRoom {
    id: string;
    code: string;
    adventureId: string;
    adventureName: string;
    playbookLabel: string | null;
    systemId: string;
}

/** The phone-side session: joins a room by code and remembers it across reloads. */
export function usePlayer() {
    const room = useState<PlayerRoom | null>('player-room', () => null);

    async function join(code: string) {
        const res = await $fetch<{ token: string; room: PlayerRoom }>('/api/player/join', {
            method: 'POST',
            body: { code },
        });
        setPlayerToken(res.token);
        room.value = res.room;
    }

    /** Re-enters the stored room, if its token is still valid. Returns whether we're in a room. */
    async function restore() {
        if (room.value) return true;
        if (!getPlayerToken()) return false;
        try {
            room.value = (await $fetch<{ room: PlayerRoom }>('/api/player/session')).room;
            return true;
        } catch {
            leave();
            return false;
        }
    }

    function leave() {
        clearPlayerToken();
        room.value = null;
    }

    return { room, join, restore, leave };
}
