import { eq } from 'drizzle-orm';
import { backgrounds, useDb } from '../../db';

export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    const formData = await readFormDataOrThrow(event);

    const name = fieldText(formData, 'name')?.trim();
    const password = fieldText(formData, 'password');
    const locationIdRaw = fieldText(formData, 'locationId');
    const locationId = locationIdRaw === '' ? null : (locationIdRaw ?? null);
    const fileField = findField(formData, 'file');
    const altFileField = findField(formData, 'altFile');
    const clearAlt = fieldText(formData, 'clearAlt') === 'true';

    if (!name || !password) {
        throw createError({ statusCode: 400, message: 'Missing required fields' });
    }

    requireAuth(password);

    const db = useDb();

    const existing = await db.select().from(backgrounds).where(eq(backgrounds.id, id));
    const background = existing[0];
    if (!background) throw createError({ statusCode: 404, message: 'Background not found' });

    const ts = Date.now();
    const pathPrefix = background.storagePath.split('/backgrounds/')[0];

    let storagePath = background.storagePath;
    if (fileField?.data) {
        const newPath = `${pathPrefix}/backgrounds/${ts}-${fileField.filename ?? 'background'}`;
        await uploadToStorage(newPath, fileField.data, fileField.type);
        await removeFromStorage([background.storagePath]);
        storagePath = newPath;
    }

    let altStoragePath = background.altStoragePath;
    if (clearAlt) {
        await removeFromStorage([background.altStoragePath]);
        altStoragePath = null;
    } else if (altFileField?.data) {
        const newAltPath = `${pathPrefix}/backgrounds/${ts}-alt-${altFileField.filename ?? 'background'}`;
        await uploadToStorage(newAltPath, altFileField.data, altFileField.type);
        await removeFromStorage([background.altStoragePath]);
        altStoragePath = newAltPath;
    }

    const rows = await db
        .update(backgrounds)
        .set({ name, locationId, storagePath, altStoragePath })
        .where(eq(backgrounds.id, id))
        .returning();

    return { background: toBackgroundWithUrls(rows[0]!) };
});
