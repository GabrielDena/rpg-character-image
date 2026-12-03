<script setup lang="ts">
import type { CSSProperties } from 'vue';
import type { DisplayCharacter, DisplayState, GridToken } from '~/types/display';

const state = ref<DisplayState>({
    activeAdventureId: null,
    adventure: null,
    system: null,
    activeCharacterIds: [],
    activeCharacters: [],
    activeItemIds: [],
    activeItems: [],
    selectedBackground: null,
    galleryFitMode: 'cover',
    bgFitMode: 'cover',
    displayMode: 'scene',
    tableShape: 'round' as 'round' | 'square' | 'rectangle',
    tableSeats: 4,
    tableSideSeats: 0,
    seatAssignments: [],
    showCharacters: true,
    showItems: false,
    useAltBackground: false,
    hiddenCharacterIds: [],
    hiddenTrackingCardIds: [],
    trackingCards: [],
    showTrackingCards: false,
    trackingCardsScale: 3,
    showGrid: false,
    showRoomQr: false,
    gridColumns: 20,
    gridTokens: [],
    tiles: [],
});

const container = ref<HTMLElement | null>(null);
const containerWidth = ref(import.meta.client ? window.innerWidth : 1920);
const containerHeight = ref(import.meta.client ? window.innerHeight : 1080);

onMounted(() => {
    if (!container.value) return;
    const ro = new ResizeObserver(([entry]) => {
        containerWidth.value = entry?.contentRect.width || 0;
        containerHeight.value = entry?.contentRect.height || 0;
    });
    ro.observe(container.value);
    onUnmounted(() => ro.disconnect());
});

async function fetchState() {
    const data = await $fetch<DisplayState>('/api/display-state');
    state.value = data;
    store.setAltBackground(data.useAltBackground);
}

onMounted(() => fetchState().catch(() => {}));

const store = useAppStore();
watch(
    () => store.altBackground,
    (val) => {
        state.value.useAltBackground = val;
    }
);

// ── Layout computation ──────────────────────────────────────────────────────
const visibleCharacters = computed(() => {
    const hiddenSet = new Set(state.value.hiddenCharacterIds ?? []);
    return state.value.activeCharacters.filter((c) => !hiddenSet.has(c.id));
});

const count = computed(() => visibleCharacters.value.length);

const WIDESCREEN_BREAKPOINT = 1920;

const cols = computed(() => {
    if (count.value === 0) return 1;
    const maxCols = containerWidth.value > WIDESCREEN_BREAKPOINT ? 4 : 3;
    return Math.min(count.value, maxCols);
});

// ── Display mode (derived from server state) ──────────────────────────────────
const displayMode = computed(() => state.value.displayMode);

// ── Table layout & seat interaction ───────────────────────────────────────────
const { seatPositions, standingLayout } = useTableLayout(state, visibleCharacters);
const {
    selectedSeatIndex,
    selectedStandingId,
    isAnythingSelected,
    swapping,
    clearSelection,
    clickSeat,
    clickStanding,
    clickStandingZone,
} = useSeatInteraction(state, seatPositions, fetchState);

// ── Scene transition ──────────────────────────────────────────────────────────
const { transitionPhase, activeTransition, triggerSceneTransition } = useSceneTransition(fetchState, swapping);

// A transition message bumps both counters in the same tick. Handled separately, the plain refetch ran
// first and swapped the scene before the cover was up; updates during a transition were also dropped.
let refreshAfterTransition = false;
function refreshWhenIdle() {
    if (transitionPhase.value === 'idle') fetchState().catch(() => {});
    else refreshAfterTransition = true;
}
watch(
    () => [store.displayStateVersion, store.displayTransitionVersion] as const,
    ([, transition], [, prevTransition]) => {
        if (transition !== prevTransition && transitionPhase.value === 'idle' && !swapping.value) {
            triggerSceneTransition();
        } else {
            refreshWhenIdle();
        }
    }
);
watch(() => store.trackingCardsVersion, refreshWhenIdle);
// Tiles aren't part of the display state's own broadcasts; refetch when the active adventure's list changes.
watch(
    () => store.contentUpdate,
    (update) => {
        if (update?.content !== 'tiles') return;
        if (update.adventureId === null || update.adventureId === state.value.activeAdventureId) refreshWhenIdle();
    }
);
watch(
    () => transitionPhase.value,
    (phase) => {
        if (phase === 'idle' && refreshAfterTransition) {
            refreshAfterTransition = false;
            fetchState().catch(() => {});
        }
    }
);

// ── Lightbox ────────────────────────────────────────────────────────────────
const focusedCharacter = ref<DisplayCharacter | null>(null);

watch(displayMode, () => {
    focusedCharacter.value = null;
    clearSelection();
});

function openLightbox(character: DisplayCharacter) {
    focusedCharacter.value = character;
}

function closeLightbox() {
    focusedCharacter.value = null;
}

const focusedSrc = computed(
    () => focusedCharacter.value?.profileImageUrl ?? focusedCharacter.value?.avatarUrl ?? undefined
);

const showTrackingCards = computed(
    () => state.value.showTrackingCards && (state.value.trackingCards?.length ?? 0) > 0,
);

// ── Items overlay sizing ──────────────────────────────────────────────────────
const itemCardWidth = computed(() => {
    const n = state.value.activeItems.length;
    if (n === 0) return '0px';
    // p-12 overlay padding = 96px total h, gap-6 = 24px between cards
    const gaps = 24 * (n - 1);
    const padding = 96;
    return `calc((100vw - ${padding + gaps}px) / ${n})`;
});

// max image height = viewport - overlay padding (96px) - name block (~72px)
const itemImageMaxHeight = computed(() => `calc(100vh - ${96 + 72}px)`);

// ── Tactical grid ───────────────────────────────────────────────────────────
// Two layered line sets (dark halo + light line) so the grid reads on any background.
const gridStyle = computed<CSSProperties>(() => {
    const cell = Math.max(1, containerWidth.value / (state.value.gridColumns || 20));
    const line = (color: string, w: number) =>
        `linear-gradient(to right, ${color} ${w}px, transparent ${w}px), linear-gradient(to bottom, ${color} ${w}px, transparent ${w}px)`;
    return {
        backgroundImage: `${line('rgba(255,255,255,0.55)', 1)}, ${line('rgba(0,0,0,0.45)', 3)}`,
        backgroundSize: `${cell}px ${cell}px`,
        backgroundPosition: '0 0, -1px -1px',
    };
});

const gridCellSize = computed(() => Math.max(1, containerWidth.value / (state.value.gridColumns || 20)));

const sameToken = (a: Pick<GridToken, 'kind' | 'refId'>, b: Pick<GridToken, 'kind' | 'refId'>) =>
    a.kind === b.kind && a.refId === b.refId;

/** Tiles are a floor layer: a cell holds at most one tile and one character/item on top of it. */
const sameLayer = (a: Pick<GridToken, 'kind'>, b: Pick<GridToken, 'kind'>) => (a.kind === 'tile') === (b.kind === 'tile');

/** Places (or moves) a token; one token per character/item/tile, one per cell and layer. */
async function placeToken(token: GridToken) {
    const tokens = state.value.gridTokens.filter(
        (t) => !sameToken(t, token) && !(t.col === token.col && t.row === token.row && sameLayer(t, token))
    );
    await persistTokens([...tokens, token]);
}

/** Moves a token; dropping onto a cell taken on the same layer swaps the two. */
function moveToken(ref: Pick<GridToken, 'kind' | 'refId'>, col: number, row: number) {
    const moving = state.value.gridTokens.find((t) => sameToken(t, ref));
    if (!moving) return;
    const tokens = state.value.gridTokens.map((t) => {
        if (sameToken(t, ref)) return { ...t, col, row };
        if (t.col === col && t.row === row && sameLayer(t, moving)) return { ...t, col: moving.col, row: moving.row };
        return t;
    });
    return persistTokens(tokens);
}

function removeToken(ref: Pick<GridToken, 'kind' | 'refId'>) {
    return persistTokens(state.value.gridTokens.filter((t) => !sameToken(t, ref)));
}

/** Optimistic update; re-syncs from the server if the save fails. */
async function persistTokens(tokens: GridToken[]) {
    state.value = { ...state.value, gridTokens: tokens };
    try {
        await $fetch('/api/display-state', { method: 'PATCH', body: { gridTokens: tokens } });
    } catch {
        await fetchState();
    }
}

// ── Image style ──────────────────────────────────────────────────────────────
const imageStyle = computed<CSSProperties>(() => {
    if (!containerHeight.value) return {};
    const rows = Math.ceil(count.value / cols.value);
    const gap = 4;
    const maxH = Math.floor((containerHeight.value - gap * (rows - 1)) / rows);
    return {
        maxHeight: `${maxH}px`,
        breakInside: 'avoid',
        objectFit: state.value.galleryFitMode,
        objectPosition: state.value.galleryFitMode === 'cover' ? 'top' : 'center',
    };
});
</script>

<template>
    <div
        ref="container"
        class="relative h-full w-full overflow-hidden"
    >
        <template v-if="state.selectedBackground">
            <div
                class="pointer-events-none absolute inset-0"
                :style="{
                    backgroundImage: `url(${state.useAltBackground && state.selectedBackground.altUrl ? state.selectedBackground.altUrl : state.selectedBackground.url})`,
                    backgroundSize: 'cover',
                    backgroundPosition: 'center',
                    ...(state.bgFitMode === 'contain' ? { filter: 'blur(28px)', transform: 'scale(1.08)' } : {}),
                }"
            />
            <div
                v-if="state.bgFitMode === 'contain'"
                class="pointer-events-none absolute inset-0"
                :style="{
                    backgroundImage: `url(${state.useAltBackground && state.selectedBackground.altUrl ? state.selectedBackground.altUrl : state.selectedBackground.url})`,
                    backgroundSize: 'contain',
                    backgroundPosition: 'center',
                    backgroundRepeat: 'no-repeat',
                }"
            />
        </template>
        <!-- Empty state (scene only) -->
        <!-- Character images (scene only, hidden while the tactical grid is showing) -->
        <Transition name="fade">
            <div
                v-if="count > 0 && displayMode === 'scene' && state.showCharacters && !state.showGrid"
                class="relative z-10 h-full w-full overflow-hidden"
                :style="{ columnCount: cols, columnGap: '4px' }"
            >
                <img
                    v-for="character in visibleCharacters"
                    :key="character.id"
                    :src="character.profileImageUrl ?? character.avatarUrl ?? undefined"
                    :alt="character.name"
                    class="block w-full cursor-pointer"
                    :style="imageStyle"
                    @click="openLightbox(character)"
                >
            </div>
        </Transition>

        <!-- Tactical grid: square cells sized from the column count, above characters, below overlays -->
        <Transition name="fade">
            <div
                v-if="state.showGrid"
                class="absolute inset-0 z-20"
            >
                <div
                    class="pointer-events-none absolute inset-0"
                    :style="gridStyle"
                />
                <DisplayGridTokens
                    :cell-size="gridCellSize"
                    :container-width="containerWidth"
                    :container-height="containerHeight"
                    :tokens="state.gridTokens ?? []"
                    :characters="state.activeCharacters"
                    :items="state.activeItems"
                    :tiles="state.tiles ?? []"
                    :interactive="displayMode === 'scene'"
                    @place="placeToken"
                    @remove="removeToken"
                    @move="moveToken"
                />
            </div>
        </Transition>

        <!-- Lightbox (scene only) -->
        <Transition name="fade">
            <div
                v-if="focusedCharacter && displayMode === 'scene' && state.showCharacters"
                class="absolute inset-0 z-50 flex cursor-pointer items-center justify-center bg-black/80"
                @click="closeLightbox"
            >
                <img
                    :src="focusedSrc"
                    :alt="focusedCharacter.name"
                    class="max-h-full max-w-full object-contain"
                    @click.stop
                >
            </div>
        </Transition>

        <!-- Items overlay -->
        <Transition name="fade">
            <div
                v-if="state.showItems && state.activeItems.length"
                class="absolute inset-0 z-40 flex items-center justify-center bg-black/70 p-12"
            >
                <div class="flex items-start justify-center gap-6">
                    <div
                        v-for="item in state.activeItems"
                        :key="item.id"
                        class="flex shrink-0 flex-col overflow-hidden rounded-2xl bg-gray-900/95 shadow-2xl ring-1 ring-white/10"
                        :style="{ width: itemCardWidth }"
                    >
                        <div class="w-full bg-gray-800">
                            <img
                                v-if="item.url"
                                :src="item.url"
                                :alt="item.name"
                                class="block w-full"
                                :style="{ maxHeight: itemImageMaxHeight, objectFit: 'contain' }"
                            >
                            <div
                                v-else
                                class="flex h-48 items-center justify-center"
                            >
                                <UIcon
                                    name="i-heroicons-archive-box"
                                    class="size-16 text-gray-600"
                                />
                            </div>
                        </div>
                        <div class="p-3">
                            <p class="text-center font-semibold text-gray-100">
                                {{ item.name }}
                            </p>
                            <p
                                v-if="item.description"
                                class="mt-1 line-clamp-3 text-center text-sm text-gray-400"
                            >
                                {{ item.description }}
                            </p>
                        </div>
                    </div>
                </div>
            </div>
        </Transition>

        <!-- Tracking Cards sidebar -->
        <Transition name="tracking-cards">
            <DisplayTrackingCards
                v-if="showTrackingCards"
                :cards="state.trackingCards ?? []"
                :hidden-ids="state.hiddenTrackingCardIds ?? []"
                :scale="state.trackingCardsScale ?? 3"
            />
        </Transition>

        <DisplayRoomCode :pinned="state.showRoomQr" />

        <SceneTransitionOverlay
            v-if="transitionPhase !== 'idle'"
            :phase="transitionPhase"
            :transition="activeTransition"
        />

        <!-- Table view -->
        <Transition name="fade">
            <DisplayTable
                v-if="displayMode === 'table' && state.showCharacters"
                :table-shape="state.tableShape"
                :seat-positions="seatPositions"
                :standing-layout="standingLayout"
                :selected-seat-index="selectedSeatIndex"
                :selected-standing-id="selectedStandingId"
                :is-anything-selected="isAnythingSelected"
                @click-seat="clickSeat"
                @click-standing="clickStanding"
                @click-standing-zone="clickStandingZone"
            />
        </Transition>
    </div>
</template>

<style scoped>
.fade-enter-active,
.fade-leave-active {
    transition: opacity 0.4s ease;
}
.fade-enter-from,
.fade-leave-to {
    opacity: 0;
}

.tracking-cards-enter-active,
.tracking-cards-leave-active {
    transition: opacity 0.4s ease, transform 0.4s ease;
}
.tracking-cards-enter-from,
.tracking-cards-leave-to {
    opacity: 0;
    transform: translateX(12px);
}
</style>
