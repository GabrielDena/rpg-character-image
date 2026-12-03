import type { AdventurePayload } from '#shared/types/sync';
import { eq } from 'drizzle-orm';
import { backgrounds, useDb } from '../../db';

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

    const existing = await db.select().from(backgrounds).where(eq(backgrounds.id, id));
    const background = existing[0];
    if (!background) throw createError({ statusCode: 404, message: 'Background not found' });

    const ts = Date.now();
    const pathPrefix = background.storagePath.split('/backgrounds/')[0];

    let storagePath = background.storagePath;
    if (fileField?.data) {
        const newPath = `${pathPrefix}/backgrounds/${ts}-${storageFileName(fileField.filename, 'background')}`;
        await uploadToStorage(newPath, fileField.data, fileField.type);
        await removeFromStorage([background.storagePath]);
        storagePath = newPath;
    }

    let altStoragePath = background.altStoragePath;
    if (clearAlt) {
        await removeFromStorage([background.altStoragePath]);
        altStoragePath = null;
    } else if (altFileField?.data) {
        const newAltPath = `${pathPrefix}/backgrounds/${ts}-alt-${storageFileName(altFileField.filename, 'background')}`;
        await uploadToStorage(newAltPath, altFileField.data, altFileField.type);
        await removeFromStorage([background.altStoragePath]);
        altStoragePath = newAltPath;
    }

    const rows = await db
        .update(backgrounds)
        .set({ name, locationId, storagePath, altStoragePath })
        .where(eq(backgrounds.id, id))
        .returning();

    const updated = rows[0];
    if (!updated) throw createError({ statusCode: 404, message: 'Background not found' });

    const payload: AdventurePayload = { type: 'adventure-updated', data: { activeAdventureId: updated.adventureId } };
    broadcast(payload);

    broadcastContentUpdated(updated.adventureId, 'backgrounds');

    return { background: toBackgroundWithUrls(updated) };
});
