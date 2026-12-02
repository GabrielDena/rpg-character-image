import { backgrounds, useDb } from '../db';

export default defineEventHandler(async (event) => {
    const formData = await readFormDataOrThrow(event);

    const fileField = findField(formData, 'file');
    const altFileField = findField(formData, 'altFile');
    const adventureId = fieldText(formData, 'adventureId');
    const systemId = fieldText(formData, 'systemId');
    const name = fieldText(formData, 'name')?.trim();
    const password = fieldText(formData, 'password');
    const locationId = fieldText(formData, 'locationId') || null;

    if (!fileField?.data || !adventureId || !systemId || !name || !password) {
        throw createError({ statusCode: 400, message: 'Missing required fields' });
    }

    requireAuth(password);

    const ts = Date.now();
    const folder = `${systemId}/${adventureId}/backgrounds`;
    const storagePath = `${folder}/${ts}-${fileField.filename ?? 'background'}`;
    await uploadToStorage(storagePath, fileField.data, fileField.type);

    let altStoragePath: string | null = null;
    if (altFileField?.data) {
        altStoragePath = `${folder}/${ts}-alt-${altFileField.filename ?? 'background'}`;
        await uploadToStorage(altStoragePath, altFileField.data, altFileField.type);
    }

    const db = useDb();
    const rows = await db
        .insert(backgrounds)
        .values({ adventureId, locationId, name, storagePath, altStoragePath })
        .returning();
    const background = rows[0];
    if (!background) throw createError({ statusCode: 500, message: 'Failed to create record' });

    return { background: toBackgroundWithUrls(background) };
});
