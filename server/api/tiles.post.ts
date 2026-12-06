import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { tiles, useDb } from '../db';

const fieldsSchema = z.object({
    adventureId: z.string().uuid('adventureId is required'),
    systemId: z.string().uuid('systemId is required'),
    name: z.string().min(1, 'Name is required').max(255),
    section: z.string().max(20, 'Section must be at most 20 characters').nullable(),
});

export default defineEventHandler(async (event) => {
    const formData = await readFormDataOrThrow(event);

    const fileField = findField(formData, 'file');
    const { adventureId, systemId, name, section } = parseOrThrow(fieldsSchema, {
        adventureId: fieldText(formData, 'adventureId'),
        systemId: fieldText(formData, 'systemId'),
        name: fieldText(formData, 'name')?.trim(),
        section: fieldText(formData, 'section')?.trim() || null,
    });
    if (!fileField?.data?.length) throw createError({ statusCode: 400, message: 'Image is required' });

    const extras = extraFiles(formData);
    const storagePath = `${systemId}/${adventureId}/tiles/${Date.now()}-${storageFileName(fileField.filename, 'tile')}`;

    const files = storageTransaction();
    let tile: typeof tiles.$inferSelect | undefined;
    try {
        await files.upload(storagePath, fileField.data, fileField.type);
        [tile] = await useDb().insert(tiles).values({ adventureId, name, section, storagePath }).returning();
        if (!tile) throw createError({ statusCode: 500, message: 'Failed to create tile' });
        await syncTileImages(files, tile, systemId, extras, new Set());
    } catch (e) {
        await files.rollback();
        if (tile) await useDb().delete(tiles).where(eq(tiles.id, tile.id));
        throw e;
    }

    broadcastContentUpdated(tile.adventureId, 'tiles');

    return { tile: toTileWithUrl(tile, await tileImagesFor([tile.id])) };
});
