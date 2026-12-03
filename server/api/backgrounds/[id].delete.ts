import type { AdventurePayload } from '#shared/types/sync';
import { eq } from 'drizzle-orm';
import { backgrounds, useDb, displayState } from '../../db';

/** Hard delete: the row goes and so do its image files (main and alternate). */
export default defineEventHandler(async (event) => {
    const id = getRouterParam(event, 'id');
    if (!id) throw createError({ statusCode: 400, message: 'id is required' });

    const db = useDb();
    // display_state points at the selected background with no ON DELETE rule, so clear it first.
    await db.update(displayState).set({ selectedBackgroundId: null }).where(eq(displayState.selectedBackgroundId, id));
    const rows = await db.delete(backgrounds).where(eq(backgrounds.id, id)).returning();
    const row = rows[0];
    if (!row) throw createError({ statusCode: 404, message: 'Background not found' });

    await removeFromStorage([row.storagePath, row.altStoragePath]);

    const payload: AdventurePayload = { type: 'adventure-updated', data: { activeAdventureId: row.adventureId } };
    broadcast(payload);

    broadcastContentUpdated(row.adventureId, 'backgrounds');

    return { ok: true };
});
