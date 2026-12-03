import { backgrounds, useDb } from '../db';

export default defineEventHandler(async (event) => {
    const formData = await readFormDataOrThrow(event);

    const fileField = findField(formData, 'file');
    const altFileField = findField(formData, 'altFile');
    const adventureId = fieldText(formData, 'adventureId');
    const systemId = fieldText(formData, 'systemId');
    const name = fieldText(formData, 'name')?.trim();
    const locationId = fieldText(formData, 'locationId') || null;

    if (!fileField?.data || !adventureId || !systemId || !name) {
        throw createError({ statusCode: 400, message: 'Missing required fields' });
    }

    const ts = Date.now();
    const folder = `${systemId}/${adventureId}/backgrounds`;
    const storagePath = `${folder}/${ts}-${storageFileName(fileField.filename, 'background')}`;
    const altStoragePath = altFileField?.data
        ? `${folder}/${ts}-alt-${storageFileName(altFileField.filename, 'background')}`
        : null;

    const files = storageTransaction();
    let background: typeof backgrounds.$inferSelect | undefined;
    try {
        await files.upload(storagePath, fileField.data, fileField.type);
        if (altStoragePath) await files.upload(altStoragePath, altFileField!.data, altFileField!.type);
        [background] = await useDb()
            .insert(backgrounds)
            .values({ adventureId, locationId, name, storagePath, altStoragePath })
            .returning();
        if (!background) throw createError({ statusCode: 500, message: 'Failed to create record' });
    } catch (e) {
        await files.rollback();
        throw e;
    }

    broadcastContentUpdated(background.adventureId, 'backgrounds');

    return { background: toBackgroundWithUrls(background) };
});
