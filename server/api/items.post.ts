import { items, useDb } from '../db';

export default defineEventHandler(async (event) => {
    const formData = await readFormDataOrThrow(event);

    const fileField = findField(formData, 'file');
    const adventureId = fieldText(formData, 'adventureId');
    const systemId = fieldText(formData, 'systemId');
    const name = fieldText(formData, 'name')?.trim();
    const description = fieldText(formData, 'description')?.trim() || null;
    const categoryId = fieldText(formData, 'categoryId') || null;
    const password = fieldText(formData, 'password');

    if (!adventureId || !systemId || !name || !password) {
        throw createError({ statusCode: 400, message: 'Missing required fields' });
    }

    requireAuth(password);

    let storagePath: string | null = null;
    if (fileField?.data) {
        storagePath = `${systemId}/${adventureId}/items/${Date.now()}-${fileField.filename ?? 'item'}`;
        await uploadToStorage(storagePath, fileField.data, fileField.type);
    }

    const db = useDb();
    const rows = await db
        .insert(items)
        .values({ adventureId, categoryId, name, description, storagePath })
        .returning();
    const item = rows[0];
    if (!item) throw createError({ statusCode: 500, message: 'Failed to create item' });

    return { item: toItemWithUrl(item) };
});
