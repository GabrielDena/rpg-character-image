import { and, eq, isNull } from 'drizzle-orm';
import { locations, useDb } from '../../db';

/** Soft delete: the row (and any files it points to) is kept, just hidden from every read. */
export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    const rows = await useDb()
        .update(locations)
        .set({ deletedAt: new Date() })
        .where(and(eq(locations.id, id), isNull(locations.deletedAt)))
        .returning();
    const row = rows[0];
    if (!row) throw createError({ statusCode: 404, message: 'Location not found' });

    return { ok: true };
});
