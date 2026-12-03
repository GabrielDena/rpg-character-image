import type { CharacterUpdatedPayload } from '#shared/types/sync';
import { eq } from 'drizzle-orm';
import { characterImages, useDb } from '../db';

export default defineEventHandler(async (event) => {
    const formData = await readFormDataOrThrow(event);

    const fileField = findField(formData, 'file');
    const characterId = fieldText(formData, 'characterId');
    const { adventureId, systemId } = storageScope(event, formData);
    const isProfileStr = fieldText(formData, 'isProfile');

    if (!fileField?.data || !characterId || !adventureId || !systemId) {
        throw createError({ statusCode: 400, message: 'Missing required fields' });
    }

    await assertCharacterAccess(event, characterId);

    const isProfile = isProfileStr === 'true';
    const filename = `${Date.now()}-${storageFileName(fileField.filename, 'image')}`;
    const storagePath = `${systemId}/${adventureId}/characters/${characterId}/${filename}`;
    const db = useDb();
    const files = storageTransaction();
    let image: typeof characterImages.$inferSelect | undefined;
    try {
        await files.upload(storagePath, fileField.data, fileField.type);
        // One transaction, so a failed insert doesn't leave the character without a profile image.
        image = await db.transaction(async (tx) => {
            if (isProfile) {
                await tx.update(characterImages).set({ isProfile: false }).where(eq(characterImages.characterId, characterId));
            }
            const [row] = await tx.insert(characterImages).values({ characterId, storagePath, isProfile }).returning();
            return row;
        });
        if (!image) throw createError({ statusCode: 500, message: 'Failed to create record' });
    } catch (e) {
        await files.rollback();
        throw e;
    }

    const payload: CharacterUpdatedPayload = { type: 'character-updated', data: { characterId } };
    broadcast(payload);

    return { image };
});
