import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import { characterGroupMembers, characterGroups, characters, useDb } from '../db';

export default defineEventHandler(async (event) => {
    const auth = event.context.auth;
    const query = getQuery(event);
    // Players are pinned to their room's adventure and only see its PCs.
    const adventureId = auth?.role === 'player' ? auth.adventureId : query.adventureId;
    if (!adventureId || typeof adventureId !== 'string') {
        throw createError({ statusCode: 400, message: 'adventureId is required' });
    }
    const filters = [eq(characters.adventureId, adventureId), isNull(characters.deletedAt)];
    if (auth?.role === 'player') filters.push(eq(characters.type, 'pc'));

    const db = useDb();
    const rows = await db
        .select()
        .from(characters)
        .where(and(...filters))
        .orderBy(asc(characters.createdAt));

    const members = rows.length
        ? await db
              .select({ characterId: characterGroupMembers.characterId, groupId: characterGroupMembers.groupId })
              .from(characterGroupMembers)
              .innerJoin(characterGroups, eq(characterGroups.id, characterGroupMembers.groupId))
              .where(inArray(characterGroupMembers.characterId, rows.map((c) => c.id)))
        : [];

    const groupMap = buildMultiMap(members, (m) => m.characterId, (m) => m.groupId);

    return {
        characters: rows.map((c) => ({
            ...c,
            avatarUrl: c.avatarPath ? getPublicUrl(c.avatarPath) : null,
            groupIds: groupMap.get(c.id) ?? [],
        })),
    };
});
