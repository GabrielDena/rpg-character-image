import { and, eq, isNull } from 'drizzle-orm';
import { z } from 'zod';
import { adventures, rooms, useDb } from '../../db';

const bodySchema = z.object({ code: z.string().min(1).max(16) });

export default defineEventHandler(async (event) => {
    checkRateLimit(event);

    const { code } = parseOrThrow(bodySchema, await readBody(event));
    const rows = await useDb()
        .select({ id: rooms.id })
        .from(rooms)
        .innerJoin(adventures, eq(adventures.id, rooms.adventureId))
        .where(and(eq(rooms.code, code.trim().toUpperCase()), isNull(rooms.closedAt), isNull(adventures.deletedAt)));
    const roomId = rows[0]?.id;
    if (!roomId) throw createError({ statusCode: 404, message: 'Room not found' });

    clearRateLimit(event);
    return { token: signPlayerToken(roomId), room: await getRoomInfo(roomId) };
});
