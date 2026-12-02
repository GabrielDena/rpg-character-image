/** Every API route requires a signed-in Supabase user. The websocket and static assets stay open. */
export default defineEventHandler(async (event) => {
    if (!event.path.startsWith('/api/')) return;
    event.context.user = await requireUser(event);
});
