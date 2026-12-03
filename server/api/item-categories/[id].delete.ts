import { eq } from 'drizzle-orm';
import { itemCategories, useDb } from '../../db';

/** Hard delete. Items in the category lose it (ON DELETE SET NULL). */
export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    const db = useDb();
    const rows = await db.delete(itemCategories).where(eq(itemCategories.id, id)).returning();
    const row = rows[0];
    if (!row) throw createError({ statusCode: 404, message: 'Category not found' });

    broadcastContentUpdated(row.adventureId, 'item-categories', 'items');

    return { ok: true };
});
