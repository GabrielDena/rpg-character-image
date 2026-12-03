import type { AdventurePayload } from '#shared/types/sync';
import { eq } from 'drizzle-orm';
import { adventures, backgrounds, useDb } from '../../db';

export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    const formData = await readFormDataOrThrow(event);

    const name = fieldText(formData, 'name')?.trim();
    const locationIdRaw = fieldText(formData, 'locationId');
    const locationId = locationIdRaw === '' ? null : (locationIdRaw ?? null);
    const fileField = findField(formData, 'file');
    const altFileField = findField(formData, 'altFile');
    const clearAlt = fieldText(formData, 'clearAlt') === 'true';

    if (!name) {
        throw createError({ statusCode: 400, message: 'Missing required fields' });
    }

    const db = useDb();

    const [existing] = await db
        .select({ background: backgrounds, systemId: adventures.systemId })
        .from(backgrounds)
        .innerJoin(adventures, eq(adventures.id, backgrounds.adventureId))
        .where(eq(backgrounds.id, id));
    if (!existing) throw createError({ statusCode: 404, message: 'Background not found' });
    const { background } = existing;

    const ts = Date.now();
    // Same folder layout as backgrounds.post, from the rows rather than by parsing the old path.
    const pathPrefix = `${existing.systemId}/${background.adventureId}`;

    const files = storageTransaction();
    let storagePath = background.storagePath;
    let altStoragePath = background.altStoragePath;
    let updated: typeof backgrounds.$inferSelect | undefined;
    try {
        if (fileField?.data) {
            storagePath = `${pathPrefix}/backgrounds/${ts}-${storageFileName(fileField.filename, 'background')}`;
            await files.upload(storagePath, fileField.data, fileField.type);
            files.replace(background.storagePath);
        }
        if (clearAlt) {
            files.replace(background.altStoragePath);
            altStoragePath = null;
        } else if (altFileField?.data) {
            altStoragePath = `${pathPrefix}/backgrounds/${ts}-alt-${storageFileName(altFileField.filename, 'background')}`;
            await files.upload(altStoragePath, altFileField.data, altFileField.type);
            files.replace(background.altStoragePath);
        }
        [updated] = await db
            .update(backgrounds)
            .set({ name, locationId, storagePath, altStoragePath })
            .where(eq(backgrounds.id, id))
            .returning();
        if (!updated) throw createError({ statusCode: 404, message: 'Background not found' });
    } catch (e) {
        await files.rollback();
        throw e;
    }
    // Old files go only once the row points at the new ones.
    await files.commit();

    const payload: AdventurePayload = { type: 'adventure-updated', data: { activeAdventureId: updated.adventureId } };
    broadcast(payload);

    broadcastContentUpdated(updated.adventureId, 'backgrounds');

    return { background: toBackgroundWithUrls(updated) };
});
