import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import { characterGroupMembers, characterGroups, characters, useDb } from '../db';

export default defineEventHandler(async (event) => {
    const { adventureId } = getQuery(event);
    if (!adventureId || typeof adventureId !== 'string') {
        throw createError({ statusCode: 400, message: 'adventureId is required' });
    }

    const db = useDb();
    const rows = await db
        .select()
        .from(characters)
        .where(and(eq(characters.adventureId, adventureId), isNull(characters.deletedAt)))
        .orderBy(asc(characters.createdAt));

    const members = rows.length
        ? await db
              .select({ characterId: characterGroupMembers.characterId, groupId: characterGroupMembers.groupId })
              .from(characterGroupMembers)
              .innerJoin(characterGroups, eq(characterGroups.id, characterGroupMembers.groupId))
              .where(
                  and(
                      inArray(characterGroupMembers.characterId, rows.map((c) => c.id)),
                      isNull(characterGroups.deletedAt)
                  )
              )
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
