import { eq } from 'drizzle-orm';
import { savedScenes, useDb } from '../../db';

/** Hard delete. */
export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    const db = useDb();
    const rows = await db.delete(savedScenes).where(eq(savedScenes.id, id)).returning();
    const row = rows[0];
    if (!row) throw createError({ statusCode: 404, message: 'Scene not found' });

    broadcast({ type: 'scene-updated', data: { adventureId: row.adventureId } });

    return { ok: true };
});
