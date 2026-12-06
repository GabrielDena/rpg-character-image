import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { adventures, tiles, useDb } from '../../db';

const fieldsSchema = z.object({
    name: z.string().min(1, 'Name is required').max(255),
    section: z.string().max(20, 'Section must be at most 20 characters').nullable(),
});

/** Renames a tile, changes its section, replaces its main image (it can't be removed), and adds/replaces/removes its extra cells. */
export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    const formData = await readFormDataOrThrow(event);

    const fileField = findField(formData, 'file');
    const extras = extraFiles(formData);
    const keep = keptCells(formData);
    const { name, section } = parseOrThrow(fieldsSchema, {
        name: fieldText(formData, 'name')?.trim(),
        section: fieldText(formData, 'section')?.trim() || null,
    });

    const db = useDb();
    const [current] = await db
        .select({ tile: tiles, systemId: adventures.systemId })
        .from(tiles)
        .innerJoin(adventures, eq(adventures.id, tiles.adventureId))
        .where(eq(tiles.id, id));
    if (!current) throw createError({ statusCode: 404, message: 'Tile not found' });

    const files = storageTransaction();
    let storagePath = current.tile.storagePath;
    let tile: typeof tiles.$inferSelect | undefined;
    try {
        if (fileField?.data?.length) {
            // The folder comes from the tile's own adventure, not the client.
            storagePath = `${current.systemId}/${current.tile.adventureId}/tiles/${Date.now()}-${storageFileName(fileField.filename, 'tile')}`;
            await files.upload(storagePath, fileField.data, fileField.type);
            files.replace(current.tile.storagePath);
        }
        [tile] = await db.update(tiles).set({ name, section, storagePath }).where(eq(tiles.id, id)).returning();
        if (!tile) throw createError({ statusCode: 404, message: 'Tile not found' });
        await syncTileImages(files, tile, current.systemId, extras, keep);
    } catch (e) {
        await files.rollback();
        throw e;
    }
    // Old file goes only once the row points at the new one.
    await files.commit();

    broadcastContentUpdated(tile.adventureId, 'tiles');

    return { tile: toTileWithUrl(tile, await tileImagesFor([tile.id])) };
});
