<script setup lang="ts">
import type { DisplayTrackingCard } from '~/types/display';

const props = defineProps<{
    cards: DisplayTrackingCard[];
    hiddenIds: string[];
    /** 1–5, indexes into SCALES. */
    scale: number;
}>();

const SCALES = [0.6, 0.8, 1, 1.25, 1.5];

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

const visibleCards = computed(() => props.cards.filter((c) => !props.hiddenIds.includes(c.id)));
</script>

<template>
    <div
        class="absolute right-0 top-0 z-30 flex h-full flex-col justify-center gap-4 p-6"
        :style="{
            pointerEvents: 'none',
            transform: `scale(${SCALES[scale - 1]})`,
            transformOrigin: 'right center',
        }"
    >
        <TransitionGroup name="tracking-card-item">
        <div
            v-for="card in visibleCards"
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
</template>

<style scoped>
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
