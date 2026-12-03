import { asc, eq } from 'drizzle-orm';
import { characterItems, itemCategories, items, useDb } from '../db';

/** A character's inventory, with each item's details. Players may read their own PC's. */
export default defineEventHandler(async (event) => {
    const { characterId } = getQuery(event);
    if (!characterId || typeof characterId !== 'string') {
        throw createError({ statusCode: 400, message: 'characterId is required' });
    }

    await assertCharacterAccess(event, characterId);

    const rows = await useDb()
        .select({ entry: characterItems, item: items, categoryName: itemCategories.name })
        .from(characterItems)
        .innerJoin(items, eq(items.id, characterItems.itemId))
        .leftJoin(itemCategories, eq(itemCategories.id, items.categoryId))
        .where(eq(characterItems.characterId, characterId))
        .orderBy(asc(items.name));

    return {
        inventory: rows.map(({ entry, item, categoryName }) => ({
            ...entry,
            item: toItemWithUrl(item),
            categoryName,
        })),
    };
});
