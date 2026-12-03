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

    if (fileField?.data && (!systemId || !adventureId)) {
        throw createError({ statusCode: 400, message: 'Missing required fields' });
    }

    const files = storageTransaction();
    let storagePath = current.storagePath;
    let item: typeof items.$inferSelect | undefined;
    try {
        if (fileField?.data) {
            storagePath = `${systemId}/${adventureId}/items/${Date.now()}-${storageFileName(fileField.filename, 'item')}`;
            await files.upload(storagePath, fileField.data, fileField.type);
            files.replace(current.storagePath);
        } else if (clearImage) {
            files.replace(storagePath);
            storagePath = null;
        }
        [item] = await db
            .update(items)
            .set({
                name,
                description: description !== undefined ? description : current.description,
                categoryId: categoryId !== undefined ? categoryId : current.categoryId,
                storagePath,
            })
            .where(eq(items.id, id))
            .returning();
        if (!item) throw createError({ statusCode: 404, message: 'Item not found' });
    } catch (e) {
        await files.rollback();
        throw e;
    }
    // Old file goes only once the row points at the new one.
    await files.commit();

    const payload: AdventurePayload = { type: 'adventure-updated', data: { activeAdventureId: item.adventureId } };
    broadcast(payload);

    broadcastContentUpdated(item.adventureId, 'items');

    return { item: toItemWithUrl(item) };
});
