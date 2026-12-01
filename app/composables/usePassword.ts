export function usePassword() {
    return () => localStorage.getItem('app_password') ?? '';
}
