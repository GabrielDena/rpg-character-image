import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { adventures, rooms, useDb } from '../db';

const bodySchema = z.object({ adventureId: z.string().uuid() });

/** Opens a room for an adventure. Only one room is open at a time, so any previous one is closed. */
export default defineEventHandler(async (event) => {
    const { adventureId } = parseOrThrow(bodySchema, await readBody(event));

    const db = useDb();
    const adventure = (
        await db
            .select({ id: adventures.id })
            .from(adventures)
            .where(and(eq(adventures.id, adventureId), isNull(adventures.deletedAt)))
    )[0];
    if (!adventure) throw createError({ statusCode: 404, message: 'Adventure not found' });

    await db.update(rooms).set({ closedAt: new Date() }).where(isNull(rooms.closedAt));

    // A collision on the unique code is vanishingly unlikely; retry a few times anyway.
    for (let attempt = 0; attempt < 5; attempt++) {
        const inserted = await db
            .insert(rooms)
            .values({ code: generateRoomCode(), adventureId })
            .onConflictDoNothing({ target: rooms.code })
            .returning({ id: rooms.id });
        const id = inserted[0]?.id;
        if (id) return { room: await getRoomInfo(id) };
    }
    throw createError({ statusCode: 500, message: 'Could not generate a room code' });
});
