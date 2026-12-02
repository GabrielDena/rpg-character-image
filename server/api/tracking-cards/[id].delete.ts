import type { TrackingCardUpdatedPayload } from '#shared/types/sync';
import { eq } from 'drizzle-orm';
import { trackingCards, useDb } from '../../db';

/** Hard delete. */
export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    const db = useDb();
    const rows = await db.delete(trackingCards).where(eq(trackingCards.id, id)).returning();
    const row = rows[0];
    if (!row) throw createError({ statusCode: 404, message: 'Tracking card not found' });

    const payload: TrackingCardUpdatedPayload = {
        type: 'tracking-card-updated',
        data: { adventureId: row.adventureId },
    };
    broadcast(payload);

    return { ok: true };
});
