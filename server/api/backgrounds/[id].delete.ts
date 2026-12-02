import type { AdventurePayload } from '#shared/types/sync';
import { and, eq, isNull } from 'drizzle-orm';
import { backgrounds, useDb } from '../../db';

/** Soft delete: the row (and any files it points to) is kept, just hidden from every read. */
export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    const rows = await useDb()
        .update(backgrounds)
        .set({ deletedAt: new Date() })
        .where(and(eq(backgrounds.id, id), isNull(backgrounds.deletedAt)))
        .returning();
    const row = rows[0];
    if (!row) throw createError({ statusCode: 404, message: 'Background not found' });

    const payload: AdventurePayload = { type: 'adventure-updated', data: { activeAdventureId: row.adventureId } };
    broadcast(payload);

    return { ok: true };
});
