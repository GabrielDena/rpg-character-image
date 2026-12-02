import { and, asc, eq, isNull } from 'drizzle-orm';
import { itemCategories, items, useDb } from '../db';

export default defineEventHandler(async (event) => {
    const { adventureId } = getQuery(event);
    if (!adventureId || typeof adventureId !== 'string') {
        throw createError({ statusCode: 400, message: 'adventureId is required' });
    }

    const db = useDb();
    const rows = await db
        .select()
        .from(items)
        .where(and(eq(items.adventureId, adventureId), isNull(items.deletedAt)))
        .orderBy(asc(items.name));

    const deletedCategories = await deletedIds(itemCategories, adventureId);
    return {
        items: rows.map((item) =>
            toItemWithUrl(item.categoryId && deletedCategories.has(item.categoryId) ? { ...item, categoryId: null } : item)
        ),
    };
});
