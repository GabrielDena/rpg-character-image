export default defineNuxtRouteMiddleware((to) => {
    if (import.meta.server) return;
    if (isPlayerPath(to.path)) return; // players join with a room code, not a login
    const { isAuthenticated } = useAuth();
    if (!isAuthenticated.value && to.path !== '/login') return navigateTo('/login');
    if (isAuthenticated.value && to.path === '/login') return navigateTo('/');
});
