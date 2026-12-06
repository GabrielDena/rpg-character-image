import { asc, eq } from 'drizzle-orm';
import { tiles, useDb } from '../db';

export default defineEventHandler(async (event) => {
    const { adventureId } = getQuery(event);
    if (!adventureId || typeof adventureId !== 'string') {
        throw createError({ statusCode: 400, message: 'adventureId is required' });
    }

    const rows = await useDb()
        .select()
        .from(tiles)
        .where(eq(tiles.adventureId, adventureId))
        .orderBy(asc(tiles.section), asc(tiles.name));

    const extras = await tileImagesFor(rows.map((r) => r.id));
    return { tiles: rows.map((r) => toTileWithUrl(r, extras.filter((e) => e.tileId === r.id))) };
});
