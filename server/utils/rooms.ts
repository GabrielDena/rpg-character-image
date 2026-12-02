import { eq } from 'drizzle-orm';
import { adventures, rooms, useDb } from '../db';

// No 0/O/1/I/L: players read this off a screen and type it on a phone.
const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 6;

export function generateRoomCode(): string {
    const bytes = crypto.getRandomValues(new Uint8Array(CODE_LENGTH));
    return Array.from(bytes, (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

/** What the DM panel and the player screen show about a room. */
export async function getRoomInfo(roomId: string) {
    const rows = await useDb()
        .select({
            id: rooms.id,
            code: rooms.code,
            adventureId: adventures.id,
            adventureName: adventures.name,
            playbookLabel: adventures.playbookLabel,
            systemId: adventures.systemId,
        })
        .from(rooms)
        .innerJoin(adventures, eq(adventures.id, rooms.adventureId))
        .where(eq(rooms.id, roomId));
    return rows[0] ?? null;
}
