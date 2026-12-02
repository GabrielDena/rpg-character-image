import type { CharacterUpdatedPayload } from '#shared/types/sync';
import { and, eq, isNull } from 'drizzle-orm';
import { characterImages, useDb } from '../../db';

/** Soft delete: the row (and any files it points to) is kept, just hidden from every read. */
export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    const rows = await useDb()
        .update(characterImages)
        .set({ deletedAt: new Date() })
        .where(and(eq(characterImages.id, id), isNull(characterImages.deletedAt)))
        .returning();
    const row = rows[0];
    if (!row) throw createError({ statusCode: 404, message: 'Image not found' });

    const payload: CharacterUpdatedPayload = {
        type: 'character-updated',
        data: { characterId: row.characterId },
    };
    broadcast(payload);

    return { success: true };
});
