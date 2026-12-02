import type { TrackingCardUpdatedPayload } from '#shared/types/sync';
import { and, eq, isNull } from 'drizzle-orm';
import { trackingCards, useDb } from '../../db';

/** Soft delete: the row (and any files it points to) is kept, just hidden from every read. */
export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    const rows = await useDb()
        .update(trackingCards)
        .set({ deletedAt: new Date() })
        .where(and(eq(trackingCards.id, id), isNull(trackingCards.deletedAt)))
        .returning();
    const row = rows[0];
    if (!row) throw createError({ statusCode: 404, message: 'Tracking card not found' });

    const payload: TrackingCardUpdatedPayload = {
        type: 'tracking-card-updated',
        data: { adventureId: row.adventureId },
    };
    broadcast(payload);

    return { ok: true };
});
