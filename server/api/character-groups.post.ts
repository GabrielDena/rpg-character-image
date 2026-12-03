import { z } from 'zod';
import { characterGroups, useDb } from '../db';

const bodySchema = z.object({
    adventureId: z.string().uuid(),
    name: z.string().min(1).max(255),
});

export default defineEventHandler(async (event) => {
    const body = await readBody(event);
    const { adventureId, name } = parseOrThrow(bodySchema, body);

    const db = useDb();
    const rows = await db.insert(characterGroups).values({ adventureId, name }).returning();
    const group = rows[0];
    if (!group) throw createError({ statusCode: 500, message: 'Failed to create group' });

    broadcastContentUpdated(group.adventureId, 'character-groups');

    return { group: { ...group, memberIds: [] } };
});
