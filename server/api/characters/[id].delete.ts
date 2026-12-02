import type { CharacterUpdatedPayload } from '#shared/types/sync';
import { and, eq, isNull } from 'drizzle-orm';
import { characters, useDb } from '../../db';

/** Soft delete: the row (and any files it points to) is kept, just hidden from every read. */
export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    const rows = await useDb()
        .update(characters)
        .set({ deletedAt: new Date() })
        .where(and(eq(characters.id, id), isNull(characters.deletedAt)))
        .returning();
    const row = rows[0];
    if (!row) throw createError({ statusCode: 404, message: 'Character not found' });

    const payload: CharacterUpdatedPayload = { type: 'character-updated', data: { characterId: row.id } };
    broadcast(payload);

    return { ok: true };
});
