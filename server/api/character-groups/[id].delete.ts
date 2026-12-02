import { eq } from 'drizzle-orm';
import { characterGroups, useDb } from '../../db';

export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    const db = useDb();
    const rows = await db.delete(characterGroups).where(eq(characterGroups.id, id)).returning();
    if (!rows.length) throw createError({ statusCode: 404, message: 'Group not found' });

    return { ok: true };
});
