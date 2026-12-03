import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { locations, useDb } from '../../db';

const bodySchema = z.object({
    name: z.string().min(1, 'Name is required').max(255),
});

export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    const body = await readBody(event);
    const { name } = parseOrThrow(bodySchema, body);

    const db = useDb();
    const rows = await db.update(locations).set({ name }).where(eq(locations.id, id)).returning();
    const location = rows[0];
    if (!location) throw createError({ statusCode: 404, message: 'Location not found' });

    broadcastContentUpdated(location.adventureId, 'locations');

    return { location };
});
