/** Helpers for PATCHing `/api/display-state` from the session page. */
export function useDisplayPatch() {
    const getPassword = usePassword();

    async function patchDisplayState(fields: Record<string, unknown>) {
        await $fetch('/api/display-state', {
            method: 'PATCH',
            body: { ...fields, password: getPassword() },
        });
    }

    /** PATCH a single display-state field, then mirror it locally. Failures are non-fatal. */
    async function patchDisplayField<T>(field: string, local: Ref<T>, saving: Ref<boolean>, next: T) {
        saving.value = true;
        try {
            await patchDisplayState({ [field]: next });
            local.value = next;
        } catch {
            // non-fatal
        } finally {
            saving.value = false;
        }
    }

    return { patchDisplayState, patchDisplayField };
}
