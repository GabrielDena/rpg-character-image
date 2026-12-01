import type { Adventure, System } from '#shared/types/models';

interface AdventureHooks {
    /** Called after the adventure is persisted; load per-adventure data here. */
    onSelected: (adventure: Adventure) => Promise<void>;
    /** Called after the adventure is cleared; reset per-adventure state here. */
    onCleared: () => void;
}

export function useSessionAdventure(hooks: AdventureHooks) {
    const { patchDisplayState } = useDisplayPatch();
    const showError = useErrorToast();

    const activeAdventureId = ref<string | null>(null);
    const activeAdventure = ref<Adventure | null>(null);
    const activeSystem = ref<System | null>(null);
    const settingAdventure = ref(false);

    function setActive(adventure: Adventure | null, system: System | null) {
        activeAdventureId.value = adventure?.id ?? null;
        activeAdventure.value = adventure;
        activeSystem.value = system;
    }

    async function onAdventureSelected(adventure: Adventure, system: System) {
        settingAdventure.value = true;
        try {
            await patchDisplayState({ activeAdventureId: adventure.id });
            setActive(adventure, system);
            await hooks.onSelected(adventure);
        } catch (e: unknown) {
            showError('Failed to set campaign', e);
        } finally {
            settingAdventure.value = false;
        }
    }

    async function onAdventureCleared() {
        settingAdventure.value = true;
        try {
            await patchDisplayState({ activeAdventureId: null });
            setActive(null, null);
            hooks.onCleared();
        } catch {
            // non-fatal
        } finally {
            settingAdventure.value = false;
        }
    }

    return {
        activeAdventureId,
        activeAdventure,
        activeSystem,
        settingAdventure,
        setActive,
        onAdventureSelected,
        onAdventureCleared,
    };
}
