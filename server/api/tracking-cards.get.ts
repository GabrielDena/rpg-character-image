import { and, eq, isNull } from 'drizzle-orm';
import { characters, trackingCards, useDb } from '../db';

export default defineEventHandler(async (event) => {
    const query = getQuery(event);
    const adventureId = query.adventureId;
    if (typeof adventureId !== 'string') throw createError({ statusCode: 400, message: 'adventureId is required' });

    const db = useDb();
    const cards = await db
        .select()
        .from(trackingCards)
        .where(and(eq(trackingCards.adventureId, adventureId), isNull(trackingCards.deletedAt)))
        .orderBy(trackingCards.sortOrder, trackingCards.createdAt);

    const deletedCharacters = await deletedIds(characters, adventureId);
    return {
        trackingCards: cards.map((card) =>
            card.characterId && deletedCharacters.has(card.characterId) ? { ...card, characterId: null } : card
        ),
    };
});
