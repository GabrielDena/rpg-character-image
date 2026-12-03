import { and, eq, isNull } from 'drizzle-orm';
import type { AdventurePayload } from '#shared/types/sync';
import { displayState, rooms, useDb } from '../../db';

/** Closing a room also revokes every player token issued for it. */
export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    const db = useDb();
    await db
        .update(rooms)
        .set({ closedAt: new Date() })
        .where(and(eq(rooms.id, id), isNull(rooms.closedAt)));

    // The QR code points at this room, so it goes away with it.
    await db.update(displayState).set({ showRoomQr: false, updatedAt: new Date() });
    const payload: AdventurePayload = { type: 'adventure-updated', data: { activeAdventureId: null } };
    broadcast(payload);
    return { ok: true };
});
