import { and, eq, isNull } from 'drizzle-orm';
import { rooms, useDb } from '../../db';

/** Closing a room also revokes every player token issued for it. */
export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    await useDb()
        .update(rooms)
        .set({ closedAt: new Date() })
        .where(and(eq(rooms.id, id), isNull(rooms.closedAt)));
    return { ok: true };
});
