import { and, eq, isNull, sql } from 'drizzle-orm';
import { z } from 'zod';
import { characterItems, characters, items, useDb } from '../db';

const bodySchema = z.object({
    characterId: z.string().uuid(),
    itemId: z.string().uuid(),
    quantity: z.number().int().min(1).max(999).default(1),
});

/** DM only: gives a character an item. Giving one they already carry adds to the quantity. */
export default defineEventHandler(async (event) => {
    const { characterId, itemId, quantity } = parseOrThrow(bodySchema, await readBody(event));

    const db = useDb();
    const [character] = await db
        .select({ adventureId: characters.adventureId })
        .from(characters)
        .where(and(eq(characters.id, characterId), isNull(characters.deletedAt)));
    if (!character) throw createError({ statusCode: 404, message: 'Character not found' });

    // An item can only go to a character of its own adventure.
    const [item] = await db
        .select({ id: items.id })
        .from(items)
        .where(and(eq(items.id, itemId), eq(items.adventureId, character.adventureId)));
    if (!item) throw createError({ statusCode: 404, message: 'Item not found' });

    const [entry] = await db
        .insert(characterItems)
        .values({ characterId, itemId, quantity })
        .onConflictDoUpdate({
            target: [characterItems.characterId, characterItems.itemId],
            set: { quantity: sql`least(${characterItems.quantity} + ${quantity}, 999)` },
        })
        .returning();

    broadcastContentUpdated(character.adventureId, 'inventory');
    return { entry };
});
