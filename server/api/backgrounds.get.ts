import { and, asc, eq, isNull } from 'drizzle-orm';
import { backgrounds, locations, useDb } from '../db';

export default defineEventHandler(async (event) => {
    const { adventureId } = getQuery(event);
    if (!adventureId || typeof adventureId !== 'string') {
        throw createError({ statusCode: 400, message: 'adventureId is required' });
    }

    const db = useDb();
    const rows = await db
        .select()
        .from(backgrounds)
        .where(and(eq(backgrounds.adventureId, adventureId), isNull(backgrounds.deletedAt)))
        .orderBy(asc(backgrounds.name));

    const deletedLocations = await deletedIds(locations, adventureId);
    return {
        backgrounds: rows.map((bg) =>
            toBackgroundWithUrls(bg.locationId && deletedLocations.has(bg.locationId) ? { ...bg, locationId: null } : bg)
        ),
    };
});
