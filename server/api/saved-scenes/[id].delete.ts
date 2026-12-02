import { and, eq, isNull } from 'drizzle-orm';
import { savedScenes, useDb } from '../../db';

/** Soft delete: the row (and any files it points to) is kept, just hidden from every read. */
export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    const rows = await useDb()
        .update(savedScenes)
        .set({ deletedAt: new Date() })
        .where(and(eq(savedScenes.id, id), isNull(savedScenes.deletedAt)))
        .returning();
    const row = rows[0];
    if (!row) throw createError({ statusCode: 404, message: 'Scene not found' });

    broadcast({ type: 'scene-updated', data: { adventureId: row.adventureId } });

    return { ok: true };
});
