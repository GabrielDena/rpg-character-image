import { eq } from 'drizzle-orm';
import { characterImages, useDb } from '../db';

export default defineEventHandler(async (event) => {
    const formData = await readFormDataOrThrow(event);

    const fileField = findField(formData, 'file');
    const characterId = fieldText(formData, 'characterId');
    const adventureId = fieldText(formData, 'adventureId');
    const systemId = fieldText(formData, 'systemId');
    const isProfileStr = fieldText(formData, 'isProfile');

    if (!fileField?.data || !characterId || !adventureId || !systemId) {
        throw createError({ statusCode: 400, message: 'Missing required fields' });
    }

    const isProfile = isProfileStr === 'true';
    const filename = `${Date.now()}-${fileField.filename ?? 'image'}`;
    const storagePath = `${systemId}/${adventureId}/characters/${characterId}/${filename}`;
    await uploadToStorage(storagePath, fileField.data, fileField.type);

    const db = useDb();

    if (isProfile) {
        await db
            .update(characterImages)
            .set({ isProfile: false })
            .where(eq(characterImages.characterId, characterId));
    }

    const rows = await db
        .insert(characterImages)
        .values({ characterId, storagePath, isProfile })
        .returning();
    const image = rows[0];
    if (!image) throw createError({ statusCode: 500, message: 'Failed to create record' });

    return { image };
});
