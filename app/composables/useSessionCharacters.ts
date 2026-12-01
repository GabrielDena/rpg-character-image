import type { CharacterWithUrl } from '~/types/character';
import type { DisplayStateResponse } from '~/types/display';

export function useSessionCharacters() {
    const { patchDisplayState } = useDisplayPatch();
    const showError = useErrorToast();

    const allCharacters = ref<CharacterWithUrl[]>([]);
    const loadingCharacters = ref(false);
    const activeCharacterIds = ref<string[]>([]);
    const activeCharacters = ref<CharacterWithUrl[]>([]);
    const hiddenCharacterIds = ref<string[]>([]);
    const savingScene = ref(false);
    const savingHidden = ref(false);

    const pcCharacters = computed(() =>
        allCharacters.value.filter((c) => c.type === 'pc').sort((a, b) => a.name.localeCompare(b.name))
    );

    async function fetchCharacters(adventureId: string) {
        loadingCharacters.value = true;
        try {
            const { characters } = await $fetch<{ characters: CharacterWithUrl[] }>('/api/characters', {
                query: { adventureId },
            });
            allCharacters.value = characters;
        } catch (e: unknown) {
            showError('Failed to load characters', e);
        } finally {
            loadingCharacters.value = false;
        }
    }

    async function onSceneUpdated(ids: string[], withTransition = false) {
        savingScene.value = true;
        try {
            const newHidden = hiddenCharacterIds.value.filter((id) => ids.includes(id));
            const hiddenChanged = newHidden.length !== hiddenCharacterIds.value.length;
            const body: Record<string, unknown> = { activeCharacterIds: ids };
            if (hiddenChanged) body.hiddenCharacterIds = newHidden;
            if (withTransition) body.withTransition = true;
            await patchDisplayState(body);
            activeCharacterIds.value = ids;
            activeCharacters.value = allCharacters.value.filter((c) => ids.includes(c.id));
            if (hiddenChanged) hiddenCharacterIds.value = newHidden;
        } catch (e: unknown) {
            showError('Failed to update scene', e);
        } finally {
            savingScene.value = false;
        }
    }

    function onPcToggled(id: string) {
        const next = activeCharacterIds.value.includes(id)
            ? activeCharacterIds.value.filter((i) => i !== id)
            : [...activeCharacterIds.value, id];
        onSceneUpdated(next);
    }

    function onAddAllPcs() {
        const allIds = pcCharacters.value.map((c) => c.id);
        onSceneUpdated([...new Set([...activeCharacterIds.value, ...allIds])]);
    }

    async function onHiddenUpdated(ids: string[]) {
        savingHidden.value = true;
        try {
            await patchDisplayState({ hiddenCharacterIds: ids });
            hiddenCharacterIds.value = ids;
        } catch (e: unknown) {
            showError('Failed to update visibility', e);
        } finally {
            savingHidden.value = false;
        }
    }

    function applyState(state: DisplayStateResponse) {
        hiddenCharacterIds.value = state.hiddenCharacterIds ?? [];
    }

    function reset() {
        allCharacters.value = [];
        activeCharacterIds.value = [];
        activeCharacters.value = [];
    }

    return {
        allCharacters,
        loadingCharacters,
        activeCharacterIds,
        activeCharacters,
        hiddenCharacterIds,
        savingScene,
        savingHidden,
        pcCharacters,
        fetchCharacters,
        onSceneUpdated,
        onPcToggled,
        onAddAllPcs,
        onHiddenUpdated,
        applyState,
        reset,
    };
}
