import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { savedScenes, useDb } from '../db';

const bodySchema = z.object({
    adventureId: z.string().uuid(),
});

/** Soft delete: hides every saved scene of the adventure. */
export default defineEventHandler(async (event) => {
    const { adventureId } = parseOrThrow(bodySchema, await readBody(event));

    await useDb()
        .update(savedScenes)
        .set({ deletedAt: new Date() })
        .where(and(eq(savedScenes.adventureId, adventureId), isNull(savedScenes.deletedAt)));

    broadcast({ type: 'scene-updated', data: { adventureId } });

    return { ok: true };
});
