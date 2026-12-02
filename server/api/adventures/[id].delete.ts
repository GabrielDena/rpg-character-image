import type { AdventurePayload } from '#shared/types/sync';
import { and, eq, isNull } from 'drizzle-orm';
import { adventures, useDb } from '../../db';

/** Soft delete: the row (and any files it points to) is kept, just hidden from every read. */
export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    const rows = await useDb()
        .update(adventures)
        .set({ deletedAt: new Date() })
        .where(and(eq(adventures.id, id), isNull(adventures.deletedAt)))
        .returning();
    const row = rows[0];
    if (!row) throw createError({ statusCode: 404, message: 'Adventure not found' });

    const payload: AdventurePayload = { type: 'adventure-updated', data: { activeAdventureId: row.id } };
    broadcast(payload);

    return { ok: true };
});
