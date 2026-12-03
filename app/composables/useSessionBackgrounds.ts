import type { Location } from '#shared/types/models';
import type { BackgroundWithUrl } from '~/types/background';

export function useSessionBackgrounds() {
    const { patchDisplayState } = useDisplayPatch();
    const showError = useErrorToast();

    const allBackgrounds = ref<BackgroundWithUrl[]>([]);
    const allLocations = ref<Location[]>([]);
    const loadingBackgrounds = ref(false);
    const selectedBackground = ref<BackgroundWithUrl | null>(null);
    const savingBackground = ref(false);

    async function fetchLocations(adventureId: string) {
        try {
            const { locations } = await $fetch<{ locations: Location[] }>('/api/locations', {
                query: { adventureId },
            });
            allLocations.value = locations;
        } catch {
            // non-fatal
        }
    }

    /** `quiet` skips the loading state, for background refreshes pushed over the socket. */
    async function fetchBackgrounds(adventureId: string, { quiet = false } = {}) {
        if (!quiet) loadingBackgrounds.value = true;
        try {
            const { backgrounds } = await $fetch<{ backgrounds: BackgroundWithUrl[] }>('/api/backgrounds', {
                query: { adventureId },
            });
            allBackgrounds.value = backgrounds;
        } catch (e: unknown) {
            showError('Failed to load backgrounds', e);
        } finally {
            loadingBackgrounds.value = false;
        }
    }

    async function onBackgroundSelected(backgroundId: string | null) {
        savingBackground.value = true;
        try {
            await patchDisplayState({ selectedBackgroundId: backgroundId, withTransition: true });
            selectedBackground.value = allBackgrounds.value.find((c) => c.id === backgroundId) ?? null;
        } catch (e: unknown) {
            showError('Failed to update scene', e);
        } finally {
            savingBackground.value = false;
        }
    }

    /** Clears the per-adventure lists when switching campaign. */
    function reset() {
        allBackgrounds.value = [];
        allLocations.value = [];
    }

    return {
        allBackgrounds,
        allLocations,
        loadingBackgrounds,
        selectedBackground,
        savingBackground,
        fetchLocations,
        fetchBackgrounds,
        onBackgroundSelected,
        reset,
    };
}
