import { eq } from 'drizzle-orm';
import { characterGroups, useDb } from '../../db';

/** Hard delete. Memberships go with it (ON DELETE CASCADE). */
export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    const db = useDb();
    const rows = await db.delete(characterGroups).where(eq(characterGroups.id, id)).returning();
    const row = rows[0];
    if (!row) throw createError({ statusCode: 404, message: 'Group not found' });

    broadcastContentUpdated(row.adventureId, 'character-groups');

    return { ok: true };
});
