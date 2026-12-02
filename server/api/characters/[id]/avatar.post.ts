import type { CharacterUpdatedPayload } from '#shared/types/sync';
import { eq } from 'drizzle-orm';
import { characters, useDb } from '../../../db';

export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    const formData = await readFormDataOrThrow(event);

    const fileField = findField(formData, 'file');
    const adventureId = fieldText(formData, 'adventureId');
    const systemId = fieldText(formData, 'systemId');
    const password = fieldText(formData, 'password');

    if (!fileField?.data || !adventureId || !systemId || !password) {
        throw createError({ statusCode: 400, message: 'Missing required fields' });
    }

    requireAuth(password);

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
