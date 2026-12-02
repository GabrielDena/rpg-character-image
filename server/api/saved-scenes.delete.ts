import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { savedScenes, useDb } from '../db';

const bodySchema = z.object({
    adventureId: z.string().uuid(),
});

/** Hard delete: removes every saved scene of the adventure. */
export default defineEventHandler(async (event) => {
    const { adventureId } = parseOrThrow(bodySchema, await readBody(event));

    await useDb().delete(savedScenes).where(eq(savedScenes.adventureId, adventureId));

    broadcast({ type: 'scene-updated', data: { adventureId } });

    return { ok: true };
});
