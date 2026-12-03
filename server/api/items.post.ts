import { items, useDb } from '../db';

export default defineEventHandler(async (event) => {
    const formData = await readFormDataOrThrow(event);

    const fileField = findField(formData, 'file');
    const adventureId = fieldText(formData, 'adventureId');
    const systemId = fieldText(formData, 'systemId');
    const name = fieldText(formData, 'name')?.trim();
    const description = fieldText(formData, 'description')?.trim() || null;
    const categoryId = fieldText(formData, 'categoryId') || null;

    if (!adventureId || !systemId || !name) {
        throw createError({ statusCode: 400, message: 'Missing required fields' });
    }

    const storagePath = fileField?.data
        ? `${systemId}/${adventureId}/items/${Date.now()}-${storageFileName(fileField.filename, 'item')}`
        : null;

    const files = storageTransaction();
    let item: typeof items.$inferSelect | undefined;
    try {
        if (storagePath) await files.upload(storagePath, fileField!.data, fileField!.type);
        [item] = await useDb().insert(items).values({ adventureId, categoryId, name, description, storagePath }).returning();
        if (!item) throw createError({ statusCode: 500, message: 'Failed to create item' });
    } catch (e) {
        await files.rollback();
        throw e;
    }

    broadcastContentUpdated(item.adventureId, 'items');

    return { item: toItemWithUrl(item) };
});
