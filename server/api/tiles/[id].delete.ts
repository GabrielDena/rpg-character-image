import { eq } from 'drizzle-orm';
import { tiles, useDb } from '../../db';

/** Hard delete: the row goes and so does its image file. */
export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    const rows = await useDb().delete(tiles).where(eq(tiles.id, id)).returning();
    const row = rows[0];
    if (!row) throw createError({ statusCode: 404, message: 'Tile not found' });

    await removeFromStorage([row.storagePath]);

    broadcastContentUpdated(row.adventureId, 'tiles');

    return { ok: true };
});
