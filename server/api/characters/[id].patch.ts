import type { CharacterUpdatedPayload } from '#shared/types/sync';
import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { characterGroupMembers, characters, useDb } from '../../db';

const bodySchema = z.object({
    name: z.string().min(1).max(255).optional(),
    type: z.enum(['pc', 'npc']).optional(),
    playbook: z.string().max(255).nullable().optional(),
    description: z.string().max(2000).nullable().optional(),
    groupIds: z.array(z.string().uuid()).optional(),
});

export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    await assertCharacterAccess(event, id);

    const body = await readBody(event);
    const { groupIds, ...fields } = parseOrThrow(bodySchema, body);
    // Players can edit their sheet, but not promote/demote the character or reshuffle groups.
    if (event.context.auth?.role === 'player' && (fields.type !== undefined || groupIds !== undefined)) {
        throw createError({ statusCode: 403, message: 'Forbidden' });
    }

    const db = useDb();
    const alive = and(eq(characters.id, id), isNull(characters.deletedAt));
    // Check the groups before writing anything, so a bad id doesn't leave a half-applied edit.
    if (groupIds?.length) {
        const current = (await db.select({ adventureId: characters.adventureId }).from(characters).where(alive))[0];
        if (!current) throw createError({ statusCode: 404, message: 'Character not found' });
        await assertGroupsInAdventure(groupIds, current.adventureId);
    }
    // A body with only groupIds has no columns to set, which drizzle rejects, so just read the row then.
    const rows = Object.keys(fields).length
        ? await db.update(characters).set(fields).where(alive).returning()
        : await db.select().from(characters).where(alive);
    const character = rows[0];
    if (!character) throw createError({ statusCode: 404, message: 'Character not found' });

    if (groupIds !== undefined) {
        await db.delete(characterGroupMembers).where(eq(characterGroupMembers.characterId, id));
        if (groupIds.length) {
            await db.insert(characterGroupMembers).values(
                [...new Set(groupIds)].map((groupId) => ({ groupId, characterId: id }))
            );
        }
    }

    const payload: CharacterUpdatedPayload = {
        type: 'character-updated',
        data: { characterId: id },
    };
    broadcast(payload);

    return { character };
});
