import { and, asc, eq, inArray, isNull } from 'drizzle-orm';
import { characterGroupMembers, characterGroups, characters, useDb } from '../db';

export default defineEventHandler(async (event) => {
    const { adventureId } = getQuery(event);
    if (!adventureId || typeof adventureId !== 'string') {
        throw createError({ statusCode: 400, message: 'adventureId is required' });
    }

    const db = useDb();
    const groups = await db
        .select()
        .from(characterGroups)
        .where(and(eq(characterGroups.adventureId, adventureId), isNull(characterGroups.deletedAt)))
        .orderBy(asc(characterGroups.createdAt));

    const members = groups.length
        ? await db
              .select({ groupId: characterGroupMembers.groupId, characterId: characterGroupMembers.characterId })
              .from(characterGroupMembers)
              .innerJoin(characters, eq(characters.id, characterGroupMembers.characterId))
              .where(
                  and(
                      inArray(characterGroupMembers.groupId, groups.map((g) => g.id)),
                      isNull(characters.deletedAt)
                  )
              )
        : [];

    const memberMap = buildMultiMap(members, (m) => m.groupId, (m) => m.characterId);

    return {
        groups: groups.map((g) => ({
            ...g,
            memberIds: memberMap.get(g.id) ?? [],
        })),
    };
});
