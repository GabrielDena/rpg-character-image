<script setup lang="ts">
import type { CSSProperties } from 'vue';
import type { DisplayCharacter, DisplayState, DisplayTrackingCard } from '~/types/display';

const state = ref<DisplayState>({
    activeAdventureId: null,
    activeCharacters: [],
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

onMounted(fetchState);

const store = useAppStore();
watch(
    () => store.displayStateVersion,
    () => {
        if (transitionPhase.value === 'idle') fetchState();
    }
);
watch(
    () => store.trackingCardsVersion,
    () => fetchState(),
);
watch(
    () => store.displayTransitionVersion,
    () => {
        triggerSceneTransition();
    }
);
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

// ── Tracking cards sidebar ────────────────────────────────────────────────────
const TRACKING_STEPS = [0, 1, 2, 2.5, 3, 3.33, 3.66, 4, 4.25, 4.5, 4.75, 5, 5.2, 5.4, 5.6, 5.8, 6];
const TRACKING_SEGMENTS = TRACKING_STEPS.slice(1).map((s) => ({
    stepValue: s,
    label: Number.isInteger(s) ? String(s) : '',
}));

const TYPE_COLORS: Record<string, string> = {
    clue: '#3b82f6',
    juice: '#f59e0b',
    tag: '#e11d48',
    status: '#10b981',
    score: '#a855f7',
};

const SCORE_STEPS = [-5, -4, -3, -2, -1, 0, 1, 2, 3, 4, 5];

function scoreSegmentFill(step: number, value: number | null) {
    const v = value ?? 0;
    if (v > 0) return step > 0 && step <= v;
    if (v < 0) return step < 0 && step >= v;
    return false;
}

function trackingSegmentFill(stepValue: number, value: number | null) {
    return (value ?? 0) >= stepValue;
}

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
        <!-- Character images (scene only) -->
        <Transition name="fade">
            <div
                v-if="count > 0 && displayMode === 'scene' && state.showCharacters"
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
                />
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
                            />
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
            <div
                v-if="showTrackingCards"
                class="absolute right-0 top-0 z-30 flex h-full flex-col justify-center gap-4 p-6"
                :style="{
                    pointerEvents: 'none',
                    transform: `scale(${[0.6, 0.8, 1, 1.25, 1.5][(state.trackingCardsScale ?? 3) - 1]})`,
                    transformOrigin: 'right center',
                }"
            >
                <TransitionGroup name="tracking-card-item">
                <div
                    v-for="card in (state.trackingCards ?? []).filter((c: DisplayTrackingCard) => !(state.hiddenTrackingCardIds ?? []).includes(c.id))"
                    :key="card.id"
                    class="flex flex-col gap-3 rounded-2xl px-5 py-4"
                    style="background: rgba(8,10,18,0.82); backdrop-filter: blur(12px); min-width: 260px; max-width: 300px; box-shadow: 0 8px 32px rgba(0,0,0,0.5);"
                >
                    <!-- Type badge + title -->
                    <div class="flex items-center gap-3">
                        <!-- Character avatar -->
                        <div
                            v-if="card.characterAvatarUrl"
                            class="size-10 shrink-0 overflow-hidden rounded-full"
                            style="box-shadow: 0 2px 8px rgba(0,0,0,0.6);"
                        >
                            <img
                                :src="card.characterAvatarUrl"
                                class="size-full object-cover"
                            />
                        </div>

                        <div class="min-w-0 flex-1">
                            <div class="flex items-center gap-2">
                                <span
                                    class="min-w-0 flex-1 truncate text-base font-semibold text-white"
                                    style="text-shadow: 0 1px 4px rgba(0,0,0,0.9)"
                                >
                                    {{ card.title }}
                                </span>
                                <span
                                    class="shrink-0 rounded-md px-2 py-1 text-[11px] font-bold uppercase tracking-wide text-white"
                                    :style="{ background: TYPE_COLORS[card.type] ?? '#6b7280' }"
                                >
                                    {{ card.type }}
                                </span>
                            </div>
                            <p
                                v-if="card.characterName"
                                class="mt-0.5 truncate text-[11px] text-white/50"
                            >
                                {{ card.characterName }}
                            </p>
                        </div>
                    </div>

                    <!-- Score bar (bidirectional -5 to +5) -->
                    <div
                        v-if="card.type === 'score'"
                        class="flex gap-0.5"
                    >
                        <div
                            v-for="s in SCORE_STEPS"
                            :key="s"
                            class="flex flex-1 items-center justify-center rounded"
                            :style="{
                                height: '24px',
                                background: scoreSegmentFill(s, card.value)
                                    ? '#a855f7'
                                    : s === 0
                                        ? 'rgba(255,255,255,0.15)'
                                        : 'rgba(255,255,255,0.08)',
                            }"
                        >
                            <span
                                class="text-[10px] font-bold leading-none"
                                :style="{ color: scoreSegmentFill(s, card.value) || s === 0 ? 'white' : 'rgba(255,255,255,0.25)' }"
                            >
                                {{ s }}
                            </span>
                        </div>
                    </div>

                    <!-- Progress bar (hidden for Tag and Score types) -->
                    <div
                        v-else-if="card.type !== 'tag'"
                        class="flex gap-0.5"
                    >
                        <div
                            v-for="seg in TRACKING_SEGMENTS"
                            :key="seg.stepValue"
                            class="flex items-center justify-center rounded"
                            :class="Number.isInteger(seg.stepValue) ? 'flex-[2]' : 'flex-1'"
                            :style="{
                                height: '24px',
                                background: trackingSegmentFill(seg.stepValue, card.value)
                                    ? (TYPE_COLORS[card.type] ?? '#6b7280')
                                    : 'rgba(255,255,255,0.08)',
                            }"
                        >
                            <span
                                v-if="seg.label"
                                class="text-[11px] font-bold leading-none"
                                :style="{ color: trackingSegmentFill(seg.stepValue, card.value) ? 'white' : 'rgba(255,255,255,0.25)' }"
                            >
                                {{ seg.label }}
                            </span>
                        </div>
                    </div>
                </div>
                </TransitionGroup>
            </div>
        </Transition>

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

.tracking-card-item-enter-active,
.tracking-card-item-leave-active {
    transition: opacity 0.45s ease, transform 0.45s ease;
}
.tracking-card-item-enter-from {
    opacity: 0;
    transform: translateX(110%);
}
.tracking-card-item-leave-to {
    opacity: 0;
    transform: translateX(110%);
}
.tracking-card-item-move {
    transition: transform 0.45s ease;
}
</style>
