import { and, eq, isNull } from 'drizzle-orm';
import { itemCategories, useDb } from '../../db';

/** Soft delete: the row (and any files it points to) is kept, just hidden from every read. */
export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    const rows = await useDb()
        .update(itemCategories)
        .set({ deletedAt: new Date() })
        .where(and(eq(itemCategories.id, id), isNull(itemCategories.deletedAt)))
        .returning();
    const row = rows[0];
    if (!row) throw createError({ statusCode: 404, message: 'Category not found' });

    return { ok: true };
});
