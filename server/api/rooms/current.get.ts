import { and, desc, eq, isNull } from 'drizzle-orm';
import { adventures, rooms, useDb } from '../../db';

export default defineEventHandler(async () => {
    const rows = await useDb()
        .select({ id: rooms.id })
        .from(rooms)
        .innerJoin(adventures, eq(adventures.id, rooms.adventureId))
        .where(and(isNull(rooms.closedAt), isNull(adventures.deletedAt)))
        .orderBy(desc(rooms.createdAt))
        .limit(1);
    const id = rows[0]?.id;
    return { room: id ? await getRoomInfo(id) : null };
});
