import type { DisplayStateResponse } from '~/types/display';

type FitMode = 'cover' | 'contain';
type TableShape = 'round' | 'square' | 'rectangle';

export const GRID_SIZES = [
    { label: 'Extra large', columns: 8 },
    { label: 'Large', columns: 12 },
    { label: 'Medium', columns: 20 },
    { label: 'Small', columns: 32 },
] as const;

/** Display configuration: fit modes, visibility toggles, table layout, alt background, tracking cards. */
export function useSessionDisplay() {
    const store = useAppStore();
    const { patchDisplayState, patchDisplayField } = useDisplayPatch();
    const showError = useErrorToast();

    // Fit modes
    const galleryFitMode = ref<FitMode>('cover');
    const savingFitMode = ref(false);
    const bgFitMode = ref<FitMode>('cover');
    const savingBgFitMode = ref(false);

    // Show/hide
    const showCharacters = ref(true);
    const savingShowCharacters = ref(false);
    const showItems = ref(false);
    const savingShowItems = ref(false);
    const showTrackingCards = ref(false);
    const savingShowTrackingCards = ref(false);
    const trackingCardsScale = ref(3);
    const savingTrackingCardsScale = ref(false);
    const hiddenTrackingCardIds = ref<string[]>([]);
    const savingHiddenTrackingCards = ref(false);

    // Table / display mode
    const displayMode = ref<'scene' | 'table'>('scene');
    const tableShape = ref<TableShape>('round');
    const tableSeats = ref(4);
    const tableSideSeats = ref(0);
    const savingTableConfig = ref(false);

    // Tactical grid overlay
    const showGrid = ref(false);
    const savingShowGrid = ref(false);
    const gridColumns = ref(20);

    const useAltBackground = ref(false);

    const toggleShowItems = () => patchDisplayField('showItems', showItems, savingShowItems, !showItems.value);
    const toggleShowTrackingCards = () =>
        patchDisplayField('showTrackingCards', showTrackingCards, savingShowTrackingCards, !showTrackingCards.value);
    const toggleShowCharacters = () =>
        patchDisplayField('showCharacters', showCharacters, savingShowCharacters, !showCharacters.value);
    const toggleFitMode = () =>
        patchDisplayField('galleryFitMode', galleryFitMode, savingFitMode, galleryFitMode.value === 'cover' ? 'contain' : 'cover');
    const toggleBgFitMode = () =>
        patchDisplayField('bgFitMode', bgFitMode, savingBgFitMode, bgFitMode.value === 'cover' ? 'contain' : 'cover');

    const toggleShowGrid = () => patchDisplayField('showGrid', showGrid, savingShowGrid, !showGrid.value);

    /** Cycles Extra large → Large → Medium → Small → Extra large. More columns = smaller cells. */
    function cycleGridSize() {
        const current = GRID_SIZES.findIndex((s) => s.columns === gridColumns.value);
        const next = GRID_SIZES[(current + 1) % GRID_SIZES.length]!;
        return patchDisplayField('gridColumns', gridColumns, savingShowGrid, next.columns);
    }

    function changeTrackingCardsScale(delta: 1 | -1) {
        const next = Math.min(5, Math.max(3, trackingCardsScale.value + delta));
        if (next === trackingCardsScale.value) return;
        return patchDisplayField('trackingCardsScale', trackingCardsScale, savingTrackingCardsScale, next);
    }

    async function onHiddenTrackingCardsUpdated(ids: string[]) {
        savingHiddenTrackingCards.value = true;
        try {
            await patchDisplayState({ hiddenTrackingCardIds: ids });
            hiddenTrackingCardIds.value = ids;
        } catch (e: unknown) {
            showError('Failed to update visibility', e);
        } finally {
            savingHiddenTrackingCards.value = false;
        }
    }

    async function onSetScene() {
        savingTableConfig.value = true;
        try {
            await patchDisplayState({ displayMode: 'scene' });
            displayMode.value = 'scene';
        } catch {
            // non-fatal
        } finally {
            savingTableConfig.value = false;
        }
    }

    async function onSetTable(config: { shape: TableShape; seats: number; sideSeats: number }) {
        savingTableConfig.value = true;
        try {
            await patchDisplayState({
                displayMode: 'table',
                tableShape: config.shape,
                tableSeats: config.seats,
                tableSideSeats: config.sideSeats,
            });
            displayMode.value = 'table';
            tableShape.value = config.shape;
            tableSeats.value = config.seats;
            tableSideSeats.value = config.sideSeats;
        } catch {
            // non-fatal
        } finally {
            savingTableConfig.value = false;
        }
    }

    async function onToggleAltBackground() {
        const next = !useAltBackground.value;
        useAltBackground.value = next;
        store.setAltBackground(next);
        try {
            await patchDisplayState({ useAltBackground: next });
        } catch {
            useAltBackground.value = !next;
            store.setAltBackground(!next);
        }
    }

    watch(
        () => store.altBackground,
        (val) => {
            useAltBackground.value = val;
        }
    );

    function applyState(state: DisplayStateResponse) {
        galleryFitMode.value = state.galleryFitMode ?? 'cover';
        bgFitMode.value = state.bgFitMode ?? 'cover';
        displayMode.value = state.displayMode ?? 'scene';
        tableShape.value = state.tableShape ?? 'round';
        tableSeats.value = state.tableSeats ?? 4;
        tableSideSeats.value = state.tableSideSeats ?? 0;
        showCharacters.value = state.showCharacters ?? true;
        showItems.value = state.showItems ?? false;
        showTrackingCards.value = state.showTrackingCards ?? false;
        trackingCardsScale.value = state.trackingCardsScale ?? 3;
        showGrid.value = state.showGrid ?? false;
        gridColumns.value = state.gridColumns ?? 20;
        useAltBackground.value = state.useAltBackground ?? false;
        hiddenTrackingCardIds.value = state.hiddenTrackingCardIds ?? [];
    }

    /** True while any display-config write is in flight (used to ignore WS echoes). */
    const isSaving = computed(
        () =>
            savingFitMode.value ||
            savingBgFitMode.value ||
            savingTableConfig.value ||
            savingShowCharacters.value ||
            savingShowItems.value ||
            savingShowTrackingCards.value ||
            savingTrackingCardsScale.value ||
            savingShowGrid.value
    );

    return {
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
        isSaving,
        toggleShowItems,
        toggleShowTrackingCards,
        toggleShowCharacters,
        toggleFitMode,
        toggleBgFitMode,
        toggleShowGrid,
        cycleGridSize,
        changeTrackingCardsScale,
        onHiddenTrackingCardsUpdated,
        onSetScene,
        onSetTable,
        onToggleAltBackground,
        applyState,
    };
}
