import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { characterItems, characters, useDb } from '../../db';

const bodySchema = z.object({ quantity: z.number().int().min(1).max(999) });

/** DM only: sets how many of an item a character carries. */
export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });
    const { quantity } = parseOrThrow(bodySchema, await readBody(event));

    const db = useDb();
    const [entry] = await db.update(characterItems).set({ quantity }).where(eq(characterItems.id, id)).returning();
    if (!entry) throw createError({ statusCode: 404, message: 'Inventory entry not found' });

    const [character] = await db.select({ adventureId: characters.adventureId }).from(characters).where(eq(characters.id, entry.characterId));
    if (character) broadcastContentUpdated(character.adventureId, 'inventory');
    return { entry };
});
