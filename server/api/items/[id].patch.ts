import type { AdventurePayload } from '#shared/types/sync';
import { eq } from 'drizzle-orm';
import { items, useDb } from '../../db';

export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    const formData = await readFormDataOrThrow(event);

    const fileField = findField(formData, 'file');
    const name = fieldText(formData, 'name')?.trim();
    const descriptionRaw = fieldText(formData, 'description');
    const description = descriptionRaw !== undefined ? descriptionRaw.trim() || null : undefined;
    const categoryIdRaw = fieldText(formData, 'categoryId');
    const categoryId = categoryIdRaw !== undefined ? categoryIdRaw || null : undefined;
    const clearImage = fieldText(formData, 'clearImage') === 'true';
    const systemId = fieldText(formData, 'systemId');
    const adventureId = fieldText(formData, 'adventureId');

    if (!name) {
        throw createError({ statusCode: 400, message: 'Missing required fields' });
    }

    const db = useDb();
    const existing = await db.select().from(items).where(eq(items.id, id));
    const current = existing[0];
    if (!current) throw createError({ statusCode: 404, message: 'Item not found' });

    let storagePath = current.storagePath;

    if (clearImage && storagePath) {
        await removeFromStorage([storagePath]);
        storagePath = null;
    } else if (fileField?.data) {
        if (!systemId || !adventureId) throw createError({ statusCode: 400, message: 'Missing required fields' });
        // Upload first so a failed upload doesn't leave the item pointing at a deleted file.
        const newPath = `${systemId}/${adventureId}/items/${Date.now()}-${storageFileName(fileField.filename, 'item')}`;
        await uploadToStorage(newPath, fileField.data, fileField.type);
        await removeFromStorage([storagePath]);
        storagePath = newPath;
    }

    const rows = await db
        .update(items)
        .set({
            name,
            description: description !== undefined ? description : current.description,
            categoryId: categoryId !== undefined ? categoryId : current.categoryId,
            storagePath,
        })
        .where(eq(items.id, id))
        .returning();
    const item = rows[0];
    if (!item) throw createError({ statusCode: 500, message: 'Failed to update item' });

    const payload: AdventurePayload = { type: 'adventure-updated', data: { activeAdventureId: item.adventureId } };
    broadcast(payload);

    broadcastContentUpdated(item.adventureId, 'items');

    return { item: toItemWithUrl(item) };
});
