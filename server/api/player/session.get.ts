/** Lets a returning player confirm their stored token still points at an open room. */
export default defineEventHandler(async (event) => {
    const auth = event.context.auth;
    if (auth?.role !== 'player') throw createError({ statusCode: 403, message: 'Forbidden' });

    const room = await getRoomInfo(auth.roomId);
    if (!room) throw createError({ statusCode: 401, message: 'Unauthorized' });
    return { room };
});
