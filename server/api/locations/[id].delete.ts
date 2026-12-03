import { eq } from 'drizzle-orm';
import { locations, useDb } from '../../db';

/** Hard delete. Backgrounds in the location lose it (ON DELETE SET NULL). */
export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    const db = useDb();
    const rows = await db.delete(locations).where(eq(locations.id, id)).returning();
    const row = rows[0];
    if (!row) throw createError({ statusCode: 404, message: 'Location not found' });

    broadcastContentUpdated(row.adventureId, 'locations', 'backgrounds');

    return { ok: true };
});
