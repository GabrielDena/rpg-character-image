import type { CharacterUpdatedPayload } from '#shared/types/sync';
import { and, eq, isNull } from 'drizzle-orm';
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

    // A new key per upload: public URLs are cached (browser + CDN), so reusing one key kept showing the old avatar.
    const storagePath = `${systemId}/${adventureId}/characters/${id}/avatar-${Date.now()}.jpg`;

    const db = useDb();
    const alive = and(eq(characters.id, id), isNull(characters.deletedAt));
    const previous = (await db.select({ avatarPath: characters.avatarPath }).from(characters).where(alive))[0];
    if (!previous) throw createError({ statusCode: 404, message: 'Character not found' });

    const files = storageTransaction();
    let character: typeof characters.$inferSelect | undefined;
    try {
        await files.upload(storagePath, fileField.data, 'image/jpeg');
        files.replace(previous.avatarPath);
        [character] = await db.update(characters).set({ avatarPath: storagePath }).where(alive).returning();
        if (!character) throw createError({ statusCode: 404, message: 'Character not found' });
    } catch (e) {
        await files.rollback();
        throw e;
    }
    await files.commit();

    const payload: CharacterUpdatedPayload = {
        type: 'character-updated',
        data: { characterId: id },
    };
    broadcast(payload);

    return { character };
});
