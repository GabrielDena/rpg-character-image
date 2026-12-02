import type { CharacterUpdatedPayload } from '#shared/types/sync';
import { eq } from 'drizzle-orm';
import { characterImages, useDb } from '../../db';

/** Images are hard-deleted: the row goes and so does the file in storage. */
export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    const db = useDb();
    const existing = (await db.select().from(characterImages).where(eq(characterImages.id, id)))[0];
    if (!existing) throw createError({ statusCode: 404, message: 'Image not found' });
    await assertCharacterAccess(event, existing.characterId);

    const rows = await db.delete(characterImages).where(eq(characterImages.id, id)).returning();
    const image = rows[0];
    if (!image) throw createError({ statusCode: 404, message: 'Image not found' });

    await removeFromStorage([image.storagePath]);

    const payload: CharacterUpdatedPayload = {
        type: 'character-updated',
        data: { characterId: image.characterId },
    };
    broadcast(payload);

    return { success: true };
});
