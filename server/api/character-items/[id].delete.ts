import { eq } from 'drizzle-orm';
import { characterItems, characters, useDb } from '../../db';

/** DM only. Hard delete: the row is just a link, the item itself stays in the adventure. */
export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    const db = useDb();
    const [entry] = await db.delete(characterItems).where(eq(characterItems.id, id)).returning();
    if (!entry) throw createError({ statusCode: 404, message: 'Inventory entry not found' });

    const [character] = await db.select({ adventureId: characters.adventureId }).from(characters).where(eq(characters.id, entry.characterId));
    if (character) broadcastContentUpdated(character.adventureId, 'inventory');
    return { ok: true };
});
