import { and, eq, isNull } from 'drizzle-orm';
import { characterGroups, useDb } from '../../db';

/** Soft delete: the row (and any files it points to) is kept, just hidden from every read. */
export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    const rows = await useDb()
        .update(characterGroups)
        .set({ deletedAt: new Date() })
        .where(and(eq(characterGroups.id, id), isNull(characterGroups.deletedAt)))
        .returning();
    const row = rows[0];
    if (!row) throw createError({ statusCode: 404, message: 'Group not found' });

    return { ok: true };
});
