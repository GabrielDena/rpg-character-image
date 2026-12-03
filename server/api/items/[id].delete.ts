import type { AdventurePayload } from '#shared/types/sync';
import { eq } from 'drizzle-orm';
import { items, useDb } from '../../db';

/** Hard delete: the row goes and so does its image file. */
export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    const db = useDb();
    const rows = await db.delete(items).where(eq(items.id, id)).returning();
    const row = rows[0];
    if (!row) throw createError({ statusCode: 404, message: 'Item not found' });

    await removeFromStorage([row.storagePath]);

    const payload: AdventurePayload = { type: 'adventure-updated', data: { activeAdventureId: row.adventureId } };
    broadcast(payload);

    broadcastContentUpdated(row.adventureId, 'items');

    return { ok: true };
});
