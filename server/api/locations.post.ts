import { z } from 'zod';
import { locations, useDb } from '../db';

const bodySchema = z.object({
    adventureId: z.string().uuid(),
    name: z.string().min(1, 'Name is required').max(255),
});

export default defineEventHandler(async (event) => {
    const body = await readBody(event);
    const { adventureId, name } = parseOrThrow(bodySchema, body);

    const db = useDb();
    const rows = await db.insert(locations).values({ adventureId, name }).returning();
    const location = rows[0];
    if (!location) throw createError({ statusCode: 500, message: 'Failed to create location' });

    broadcastContentUpdated(location.adventureId, 'locations');

    return { location };
});
