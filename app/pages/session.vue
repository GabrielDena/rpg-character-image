<script setup lang="ts">
import type { DisplayStateResponse } from '~/types/display';
import type { SavedScene } from '~/types/scene';

const store = useAppStore();
const loadingState = ref(false);
const showItemsModal = ref(false);
const showInventoryModal = ref(false);

const {
    allCharacters,
    loadingCharacters,
    activeCharacterIds,
    activeCharacters,
    hiddenCharacterIds,
    savingScene,
    savingHidden,
    fetchCharacters,
    onSceneUpdated,
    onPcToggled,
    onAddAllPcs,
    onHiddenUpdated,
    pcCharacters,
    ...characters
} = useSessionCharacters();

const { allItems, activeItemIds, savingItems, fetchItems, onItemsUpdated, ...items } = useSessionItems();

const {
    allBackgrounds,
    allLocations,
    loadingBackgrounds,
    selectedBackground,
    savingBackground,
    fetchBackgrounds,
    fetchLocations,
    onBackgroundSelected,
    ...backgrounds
} = useSessionBackgrounds();

const {
    galleryFitMode,
    savingFitMode,
    bgFitMode,
    savingBgFitMode,
    showCharacters,
    savingShowCharacters,
    showItems,
    savingShowItems,
    showTrackingCards,
    savingShowTrackingCards,
    trackingCardsScale,
    savingTrackingCardsScale,
    hiddenTrackingCardIds,
    savingHiddenTrackingCards,
    displayMode,
    tableShape,
    tableSeats,
    tableSideSeats,
    savingTableConfig,
    showGrid,
    savingShowGrid,
    gridColumns,
    useAltBackground,
    toggleShowGrid,
    cycleGridSize,
    toggleShowItems,
    toggleShowTrackingCards,
    toggleShowCharacters,
    toggleFitMode,
    toggleBgFitMode,
    changeTrackingCardsScale,
    onHiddenTrackingCardsUpdated,
    onSetScene,
    onSetTable,
    onToggleAltBackground,
    ...display
} = useSessionDisplay();

const { activeAdventureId, activeAdventure, activeSystem, settingAdventure, setActive, onAdventureSelected, onAdventureCleared } =
    useSessionAdventure({
        onSelected: async (adventure) => {
            backgrounds.reset();
            const [state] = await Promise.all([
                $fetch<DisplayStateResponse>('/api/display-state'),
                fetchCharacters(adventure.id),
                fetchItems(adventure.id),
                fetchBackgrounds(adventure.id),
                fetchLocations(adventure.id),
            ]);
            // The server scopes the scene to the new adventure; take it from there, not from the old campaign.
            applyDisplayState(state);
            activeCharacterIds.value = state.activeCharacterIds;
            activeCharacters.value = state.activeCharacters;
            selectedBackground.value = state.selectedBackground;
        },
        onCleared: () => {
            characters.reset();
            items.reset();
        },
    });

const { patchDisplayState } = useDisplayPatch();
const showError = useErrorToast();

/** Applies a saved scene in one PATCH: one broadcast and one transition on the display, no races. */
async function onApplyScene(scene: SavedScene) {
    const ids = scene.characterIds;
    const hidden = hiddenCharacterIds.value.filter((id) => ids.includes(id));
    const isTable = scene.displayMode === 'table';
    savingScene.value = true;
    try {
        await patchDisplayState({
            activeCharacterIds: ids,
            hiddenCharacterIds: hidden,
            selectedBackgroundId: scene.backgroundId,
            useAltBackground: scene.useAltBackground,
            displayMode: scene.displayMode,
            ...(isTable && {
                tableShape: scene.tableShape,
                tableSeats: scene.tableSeats,
                tableSideSeats: scene.tableSideSeats,
            }),
            withTransition: true,
        });
        activeCharacterIds.value = ids;
        activeCharacters.value = allCharacters.value.filter((c) => ids.includes(c.id));
        hiddenCharacterIds.value = hidden;
        selectedBackground.value = allBackgrounds.value.find((b) => b.id === scene.backgroundId) ?? null;
        useAltBackground.value = scene.useAltBackground;
        store.setAltBackground(scene.useAltBackground);
        displayMode.value = scene.displayMode;
        if (isTable) {
            tableShape.value = scene.tableShape;
            tableSeats.value = scene.tableSeats;
            tableSideSeats.value = scene.tableSideSeats;
        }
    } catch (e: unknown) {
        showError('Failed to apply scene', e);
    } finally {
        savingScene.value = false;
    }
}

/** Copies the plain display-state fields from an API response into local refs. */
function applyDisplayState(state: DisplayStateResponse) {
    items.applyState(state);
    characters.applyState(state);
    display.applyState(state);
}

// ── WS sync ────────────────────────────────────────────────────────────────────
const isSaving = computed(
    () =>
        savingScene.value ||
        savingBackground.value ||
        settingAdventure.value ||
        savingItems.value ||
        savingHidden.value ||
        display.isSaving.value
);

// An update that lands while we're saving may come from another tab; refetch once the save is done
// instead of dropping it. (Our own echo just refetches what we already have.)
let refreshPending = false;

async function refreshFromServer() {
    if (!activeAdventureId.value) return;
    if (isSaving.value) {
        refreshPending = true;
        return;
    }
    try {
        const adventureId = activeAdventureId.value;
        const [state] = await Promise.all([
            $fetch<DisplayStateResponse>('/api/display-state'),
            fetchCharacters(adventureId),
        ]);
        applyDisplayState(state);
        activeCharacterIds.value = state.activeCharacterIds;
        activeCharacters.value = state.activeCharacters;
        selectedBackground.value = state.selectedBackground;
    } catch {
        // non-fatal
    }
}

watch(() => store.displayStateVersion, refreshFromServer);
watch(isSaving, (saving) => {
    if (!saving && refreshPending) {
        refreshPending = false;
        void refreshFromServer();
    }
});

// Another tab (the adventure pages) changed a list this screen holds.
watch(
    () => store.contentUpdate,
    (update) => {
        const adventureId = activeAdventureId.value;
        if (!update || !adventureId || (update.adventureId && update.adventureId !== adventureId)) return;
        if (update.content === 'backgrounds') void fetchBackgrounds(adventureId, { quiet: true });
        else if (update.content === 'locations') void fetchLocations(adventureId);
        else if (update.content === 'items') void fetchItems(adventureId);
    }
);

// ── Init ───────────────────────────────────────────────────────────────────────
onMounted(async () => {
    loadingState.value = true;
    try {
        const state = await $fetch<DisplayStateResponse>('/api/display-state');
        if (state.activeAdventureId && state.adventure && state.system) {
            setActive(state.adventure, state.system);
            activeCharacterIds.value = state.activeCharacterIds;
            await Promise.all([
                fetchCharacters(state.activeAdventureId),
                fetchBackgrounds(state.activeAdventureId),
                fetchLocations(state.activeAdventureId),
                fetchItems(state.activeAdventureId),
            ]);
            activeCharacters.value = allCharacters.value
                .filter((c) => state.activeCharacterIds.includes(c.id))
                .sort((a, b) => a.name.localeCompare(b.name));
            selectedBackground.value = state.selectedBackground;
        }
        applyDisplayState(state);
    } catch {
        // non-fatal
    } finally {
        loadingState.value = false;
    }
});
</script>

<template>
    <div class="flex h-full flex-col">
        <USkeleton v-if="loadingState" />
        <template v-else>
            <!-- Header -->
            <div class="flex shrink-0 items-center justify-between gap-3 border-b border-gray-800 bg-gray-900 px-4 py-3">
                <div class="flex min-w-0 items-center gap-4">
                    <h1 class="text-base font-semibold text-gray-100">Session</h1>
                    <SessionCampaignSelector
                        :active-adventure-id="activeAdventureId"
                        :active-adventure="activeAdventure"
                        :active-system="activeSystem"
                        :loading="settingAdventure"
                        @select="onAdventureSelected"
                        @clear="onAdventureCleared"
                    />
                </div>
                <SessionRoom :adventure-id="activeAdventureId" />
            </div>

            <div class="flex min-h-0 flex-1 flex-col gap-4 p-4">
                <!-- Row 1: background (3/12), display (7/12), tracking cards (2/12) -->
                <div class="grid min-h-0 flex-1 grid-cols-12 grid-rows-1 gap-3">
                    <SessionBackgroundSelector
                        class="min-w-0"
                        :class="activeAdventure ? 'col-span-3' : 'col-span-12'"
                        :backgrounds="allBackgrounds"
                        :locations="allLocations"
                        :selected-background="selectedBackground"
                        :loading="loadingBackgrounds"
                        :saving-background="savingBackground"
                        :use-alt-background="useAltBackground"
                        @select="onBackgroundSelected"
                        @toggle-alt="onToggleAltBackground"
                    />
                    <template v-if="activeAdventure">
                        <div class="col-span-7 min-w-0">
                            <SessionDisplayPanel
                                :gallery-fit-mode="galleryFitMode"
                                :saving-fit-mode="savingFitMode"
                                :bg-fit-mode="bgFitMode"
                                :saving-bg-fit-mode="savingBgFitMode"
                                :display-mode="displayMode"
                                :table-shape="tableShape"
                                :table-seats="tableSeats"
                                :table-side-seats="tableSideSeats"
                                :saving-table-config="savingTableConfig"
                                :show-characters="showCharacters"
                                :saving-show-characters="savingShowCharacters"
                                :show-items="showItems"
                                :saving-show-items="savingShowItems"
                                :active-item-count="activeItemIds.length"
                                :show-tracking-cards="showTrackingCards"
                                :saving-show-tracking-cards="savingShowTrackingCards"
                                :tracking-cards-scale="trackingCardsScale"
                                :saving-tracking-cards-scale="savingTrackingCardsScale"
                                :show-grid="showGrid"
                                :saving-show-grid="savingShowGrid"
                                :grid-columns="gridColumns"
                                @toggle-fit-mode="toggleFitMode"
                                @toggle-bg-fit-mode="toggleBgFitMode"
                                @set-scene="onSetScene"
                                @set-table="onSetTable"
                                @toggle-show-characters="toggleShowCharacters"
                                @toggle-show-items="toggleShowItems"
                                @open-items="showItemsModal = true"
                                @open-inventory="showInventoryModal = true"
                                @toggle-show-tracking-cards="toggleShowTrackingCards"
                                @increase-tracking-cards-scale="changeTrackingCardsScale(1)"
                                @decrease-tracking-cards-scale="changeTrackingCardsScale(-1)"
                                @toggle-grid="toggleShowGrid"
                                @cycle-grid-size="cycleGridSize"
                            />
                        </div>
                        <div class="col-span-2 min-w-0">
                            <SessionTrackingCardsPanel
                                :adventure-id="activeAdventure.id"
                                :hidden-ids="hiddenTrackingCardIds"
                                :saving-hidden="savingHiddenTrackingCards"
                                :all-characters="allCharacters"
                                @update-hidden="onHiddenTrackingCardsUpdated"
                            />
                        </div>
                    </template>
                </div>

                <!-- Row 2: players (3/12), characters in the scene (7/12), saved scenes (2/12) -->
                <div
                    v-if="activeAdventure"
                    class="grid min-h-0 flex-1 grid-cols-12 grid-rows-1 gap-3"
                >
                    <div class="col-span-3 min-w-0">
                        <SessionPlayerList
                            :characters="pcCharacters"
                            :active-ids="activeCharacterIds"
                            :loading="loadingCharacters"
                            @toggle="onPcToggled"
                            @add-all="onAddAllPcs"
                        />
                    </div>
                    <SessionScenePanel
                        class="col-span-7 min-w-0"
                        :adventure-id="activeAdventure.id"
                        :system-id="activeSystem!.id"
                        :active-characters="activeCharacters"
                        :active-ids="activeCharacterIds"
                        :hidden-ids="hiddenCharacterIds"
                        :loading="loadingCharacters"
                        :saving="savingScene"
                        @update="onSceneUpdated"
                        @update-hidden="onHiddenUpdated"
                    />
                    <div class="col-span-2 min-w-0">
                        <SavedScenesPanel
                            :adventure-id="activeAdventure.id"
                            :active-character-ids="activeCharacterIds"
                            :selected-background-id="selectedBackground?.id ?? null"
                            :use-alt-background="useAltBackground"
                            :display-mode="displayMode"
                            :table-shape="tableShape"
                            :table-seats="tableSeats"
                            :table-side-seats="tableSideSeats"
                            :all-characters="allCharacters"
                            :all-backgrounds="allBackgrounds"
                            @apply-scene="onApplyScene"
                        />
                    </div>
                </div>

                <SessionInventoryModal
                    v-model:open="showInventoryModal"
                    :characters="pcCharacters"
                    :all-items="allItems"
                />

                <UModal
                    v-model:open="showItemsModal"
                    title="Items"
                    :ui="{ content: 'sm:max-w-md' }"
                >
                    <template #body>
                        <SessionItemsPanel
                            :all-items="allItems"
                            :active-ids="activeItemIds"
                            :saving="savingItems"
                            @update="onItemsUpdated"
                        />
                    </template>
                </UModal>
            </div>
        </template>
    </div>
</template>

