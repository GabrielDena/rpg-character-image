import type { CharacterUpdatedPayload } from '#shared/types/sync';
import { eq } from 'drizzle-orm';
import { characters, useDb } from '../../../db';

export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    await assertCharacterAccess(event, id);

    const formData = await readFormDataOrThrow(event);

    const fileField = findField(formData, 'file');
    const { adventureId, systemId } = storageScope(event, formData);

    if (!fileField?.data || !adventureId || !systemId) {
        throw createError({ statusCode: 400, message: 'Missing required fields' });
    }

    const storagePath = `${systemId}/${adventureId}/characters/${id}/avatar.jpg`;

    await uploadToStorage(storagePath, fileField.data, 'image/jpeg', { upsert: true });

    const db = useDb();
    const rows = await db
        .update(characters)
        .set({ avatarPath: storagePath })
        .where(eq(characters.id, id))
        .returning();
    const character = rows[0];
    if (!character) throw createError({ statusCode: 404, message: 'Character not found' });

    const payload: CharacterUpdatedPayload = {
        type: 'character-updated',
        data: { characterId: id },
    };
    broadcast(payload);

    return { character };
});
