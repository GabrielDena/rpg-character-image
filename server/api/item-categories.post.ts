import { z } from 'zod';
import { itemCategories, useDb } from '../db';

const bodySchema = z.object({
    adventureId: z.string().uuid(),
    name: z.string().min(1, 'Name is required').max(255),
});

export default defineEventHandler(async (event) => {
    const body = await readBody(event);
    const { adventureId, name } = parseOrThrow(bodySchema, body);

    const db = useDb();
    const rows = await db.insert(itemCategories).values({ adventureId, name }).returning();
    const category = rows[0];
    if (!category) throw createError({ statusCode: 500, message: 'Failed to create category' });

    broadcastContentUpdated(category.adventureId, 'item-categories');

    return { category };
});
