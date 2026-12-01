import type { Item } from '#shared/types/models';
import type { DisplayStateResponse } from '~/types/display';

export function useSessionItems() {
    const { patchDisplayState } = useDisplayPatch();
    const showError = useErrorToast();

    const allItems = ref<Item[]>([]);
    const activeItemIds = ref<string[]>([]);
    const savingItems = ref(false);

    async function fetchItems(adventureId: string) {
        try {
            const { items } = await $fetch<{ items: Item[] }>('/api/items', { query: { adventureId } });
            allItems.value = items;
        } catch {
            // non-fatal
        }
    }

    async function onItemsUpdated(ids: string[]) {
        savingItems.value = true;
        try {
            await patchDisplayState({ activeItemIds: ids });
            activeItemIds.value = ids;
        } catch (e: unknown) {
            showError('Failed to update items', e);
        } finally {
            savingItems.value = false;
        }
    }

    function applyState(state: DisplayStateResponse) {
        activeItemIds.value = state.activeItemIds ?? [];
    }

    function reset() {
        allItems.value = [];
        activeItemIds.value = [];
    }

    return { allItems, activeItemIds, savingItems, fetchItems, onItemsUpdated, applyState, reset };
}
