<script setup lang="ts">
import type { DisplayStateResponse } from '~/types/display';
import type { SavedScene } from '~/types/scene';

const store = useAppStore();
const loadingState = ref(false);
const showPanelContent = ref(true);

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
    useAltBackground,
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
            activeItemIds.value = [];
            backgrounds.reset();
            await Promise.all([
                fetchCharacters(adventure.id),
                fetchItems(adventure.id),
                fetchBackgrounds(adventure.id),
                fetchLocations(adventure.id),
            ]);
        },
        onCleared: () => {
            characters.reset();
            items.reset();
        },
    });

async function onApplyScene(scene: SavedScene) {
    await onSceneUpdated(scene.characterIds, true);
    await onBackgroundSelected(scene.backgroundId);
    if (scene.useAltBackground !== useAltBackground.value) await onToggleAltBackground();
    if (scene.displayMode === 'table') {
        await onSetTable({ shape: scene.tableShape, seats: scene.tableSeats, sideSeats: scene.tableSideSeats });
    } else {
        await onSetScene();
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

watch(
    () => store.displayStateVersion,
    async () => {
        if (isSaving.value || !activeAdventureId.value) return;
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
);

// ── Init ───────────────────────────────────────────────────────────────────────
onMounted(async () => {
    loadingState.value = true;
    const state = await $fetch<DisplayStateResponse>('/api/display-state');

    try {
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
                <h1 class="text-base font-semibold text-gray-100">Session</h1>
                <SessionRoom :adventure-id="activeAdventureId" />
            </div>

            <div class="flex min-h-0 flex-1 flex-col gap-3 p-4">
                <!-- Rows 1–2: campaign (7), background (4) + display (3) -->
                <div class="grid shrink-0 grid-cols-7 gap-3">
                    <SessionCampaignSelector
                        class="col-span-7"
                        :active-adventure-id="activeAdventureId"
                        :active-adventure="activeAdventure"
                        :active-system="activeSystem"
                        :loading="settingAdventure"
                        @select="onAdventureSelected"
                        @clear="onAdventureCleared"
                    />
                    <SessionBackgroundSelector
                        v-model="showPanelContent"
                        class="col-span-5 min-w-0"
                        :backgrounds="allBackgrounds"
                        :locations="allLocations"
                        :selected-background="selectedBackground"
                        :loading="loadingBackgrounds"
                        :saving-background="savingBackground"
                        :use-alt-background="useAltBackground"
                        @select="onBackgroundSelected"
                        @toggle-alt="onToggleAltBackground"
                    />
                    <SessionDisplayPanel
                        v-model="showPanelContent"
                        class="col-span-2"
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
                        :show-tracking-cards="showTrackingCards"
                        :saving-show-tracking-cards="savingShowTrackingCards"
                        :tracking-cards-scale="trackingCardsScale"
                        :saving-tracking-cards-scale="savingTrackingCardsScale"
                        @toggle-fit-mode="toggleFitMode"
                        @toggle-bg-fit-mode="toggleBgFitMode"
                        @set-scene="onSetScene"
                        @set-table="onSetTable"
                        @toggle-show-characters="toggleShowCharacters"
                        @toggle-show-items="toggleShowItems"
                        @toggle-show-tracking-cards="toggleShowTrackingCards"
                        @increase-tracking-cards-scale="changeTrackingCardsScale(1)"
                        @decrease-tracking-cards-scale="changeTrackingCardsScale(-1)"
                    />
                </div>

                <!-- Row 3: players (1) + scene (3) + items (1) + saved (1) + tracking (1) -->
                <div
                    v-if="activeAdventure"
                    class="grid min-h-0 flex-1 grid-cols-7 gap-3"
                >
                    <SessionPlayerList
                        class="col-span-1"
                        :characters="pcCharacters"
                        :active-ids="activeCharacterIds"
                        :loading="loadingCharacters"
                        @toggle="onPcToggled"
                        @add-all="onAddAllPcs"
                    />
                    <SessionScenePanel
                        class="col-span-3 min-w-0"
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
                    <SessionItemsPanel
                        class="col-span-1"
                        :all-items="allItems"
                        :active-ids="activeItemIds"
                        :saving="savingItems"
                        @update="onItemsUpdated"
                    />
                    <SavedScenesPanel
                        class="col-span-1"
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
                    <SessionTrackingCardsPanel
                        class="col-span-1"
                        :adventure-id="activeAdventure.id"
                        :hidden-ids="hiddenTrackingCardIds"
                        :saving-hidden="savingHiddenTrackingCards"
                        :all-characters="allCharacters"
                        @update-hidden="onHiddenTrackingCardsUpdated"
                    />
                </div>
            </div>
        </template>
    </div>
</template>

