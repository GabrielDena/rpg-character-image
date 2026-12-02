import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { savedScenes, useDb } from '../db';

const bodySchema = z.object({
    adventureId: z.string().uuid(),
    password: z.string(),
});

export default defineEventHandler(async (event) => {
    const { adventureId, password } = parseOrThrow(bodySchema, await readBody(event));
    requireAuth(password);

    const db = useDb();
    await db.delete(savedScenes).where(eq(savedScenes.adventureId, adventureId));

    broadcast({ type: 'scene-updated', data: { adventureId } });

    return { ok: true };
});
