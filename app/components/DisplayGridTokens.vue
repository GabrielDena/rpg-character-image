<script setup lang="ts">
import type { DisplayCharacter, GridToken } from '~/types/display';

const props = defineProps<{
    /** Cell edge in px (container width / columns). */
    cellSize: number;
    containerWidth: number;
    containerHeight: number;
    tokens: GridToken[];
    characters: DisplayCharacter[];
    /** Whether empty cells / tokens can be clicked (scene mode only). */
    interactive: boolean;
}>();

const emit = defineEmits<{
    place: [token: GridToken];
    remove: [characterId: string];
    move: [characterId: string, col: number, row: number];
}>();

const WHEEL_AVATAR = 52;

const characterById = computed(() => new Map(props.characters.map((c) => [c.id, c])));

const placed = computed(() =>
    props.tokens
        .map((t) => ({ token: t, character: characterById.value.get(t.characterId) }))
        .filter((t): t is { token: GridToken; character: DisplayCharacter } => !!t.character)
        .filter(({ token }) => (token.col + 1) * props.cellSize <= props.containerWidth + 1)
);

// ── Wheel ────────────────────────────────────────────────────────────────────
const target = ref<{ col: number; row: number } | null>(null);

const tokenAtTarget = computed(() =>
    target.value
        ? props.tokens.find((t) => t.col === target.value!.col && t.row === target.value!.row)
        : undefined
);

const wheelRadius = computed(() => Math.max(76, (props.characters.length * (WHEEL_AVATAR + 8)) / (2 * Math.PI)));

/** Wheel centre: the cell centre, nudged inwards so the whole wheel stays on screen. */
const wheelCenter = computed(() => {
    if (!target.value) return { x: 0, y: 0 };
    const margin = wheelRadius.value + WHEEL_AVATAR / 2 + 8;
    const clamp = (v: number, max: number) => Math.min(Math.max(v, margin), Math.max(margin, max - margin));
    return {
        x: clamp((target.value.col + 0.5) * props.cellSize, props.containerWidth),
        y: clamp((target.value.row + 0.5) * props.cellSize, props.containerHeight),
    };
});

const wheelItems = computed(() =>
    props.characters.map((character, i) => {
        const angle = (2 * Math.PI * i) / props.characters.length - Math.PI / 2;
        return {
            character,
            x: Math.cos(angle) * wheelRadius.value,
            y: Math.sin(angle) * wheelRadius.value,
        };
    })
);

function onGridClick(e: MouseEvent) {
    if (!props.interactive || suppressClick) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const col = Math.floor((e.clientX - rect.left) / props.cellSize);
    const row = Math.floor((e.clientY - rect.top) / props.cellSize);
    if (col < 0 || row < 0 || (col + 1) * props.cellSize > props.containerWidth + 1) return;
    target.value = { col, row };
}

function pick(character: DisplayCharacter) {
    if (!target.value) return;
    emit('place', { characterId: character.id, ...target.value });
    target.value = null;
}

function removeAtTarget() {
    if (tokenAtTarget.value) emit('remove', tokenAtTarget.value.characterId);
    target.value = null;
}

// ── Drag to move ─────────────────────────────────────────────────────────────
const DRAG_THRESHOLD = 6;
const root = ref<HTMLElement | null>(null);
const drag = ref<{ characterId: string; startX: number; startY: number; x: number; y: number; active: boolean } | null>(
    null
);
// A drag ends with a click on the grid; swallow it so it doesn't open the wheel.
let suppressClick = false;

function localPoint(e: PointerEvent) {
    const rect = root.value!.getBoundingClientRect();
    return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

function cellAt(x: number, y: number) {
    const col = Math.floor(x / props.cellSize);
    const row = Math.floor(y / props.cellSize);
    const inside =
        col >= 0 && row >= 0 && (col + 1) * props.cellSize <= props.containerWidth + 1 && y < props.containerHeight;
    return inside ? { col, row } : null;
}

const dragCell = computed(() => (drag.value?.active ? cellAt(drag.value.x, drag.value.y) : null));

function onTokenDown(e: PointerEvent, characterId: string) {
    if (!props.interactive || e.button !== 0) return;
    const { x, y } = localPoint(e);
    drag.value = { characterId, startX: x, startY: y, x, y, active: false };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
}

function onTokenMove(e: PointerEvent) {
    if (!drag.value) return;
    const { x, y } = localPoint(e);
    const moved = Math.hypot(x - drag.value.startX, y - drag.value.startY) > DRAG_THRESHOLD;
    drag.value = { ...drag.value, x, y, active: drag.value.active || moved };
}

function onTokenUp(e: PointerEvent) {
    const d = drag.value;
    drag.value = null;
    if (!d?.active) return;
    suppressClick = true;
    setTimeout(() => (suppressClick = false), 0);
    const { x, y } = localPoint(e);
    const cell = cellAt(x, y);
    const origin = props.tokens.find((t) => t.characterId === d.characterId);
    if (cell && origin && (cell.col !== origin.col || cell.row !== origin.row)) {
        emit('move', d.characterId, cell.col, cell.row);
    }
}

// A character leaving the scene or the grid being hidden should never leave a stale wheel.
watch(
    () => props.interactive,
    (v) => {
        if (!v) target.value = null;
    }
);
</script>

<template>
    <div
        ref="root"
        class="absolute inset-0 z-20"
        :class="interactive ? 'cursor-pointer' : 'pointer-events-none'"
        @click="onGridClick"
    >
        <div
            v-for="{ token, character } in placed"
            :key="character.id"
            class="absolute flex touch-none items-center justify-center"
            :class="[
                interactive ? 'cursor-grab' : 'pointer-events-none',
                drag?.active && drag.characterId === character.id ? 'opacity-30' : '',
            ]"
            :style="{
                left: `${token.col * cellSize}px`,
                top: `${token.row * cellSize}px`,
                width: `${cellSize}px`,
                height: `${cellSize}px`,
            }"
            @pointerdown="onTokenDown($event, character.id)"
            @pointermove="onTokenMove"
            @pointerup="onTokenUp"
            @pointercancel="drag = null"
        >
            <img
                v-if="character.avatarUrl"
                :src="character.avatarUrl"
                :alt="character.name"
                draggable="false"
                class="rounded-full object-cover shadow-lg ring-2 ring-white"
                :style="{ width: `${cellSize * 0.84}px`, height: `${cellSize * 0.84}px` }"
            >
            <div
                v-else
                class="flex items-center justify-center rounded-full bg-gray-700 font-bold text-white shadow-lg ring-2 ring-white"
                :style="{ width: `${cellSize * 0.84}px`, height: `${cellSize * 0.84}px` }"
            >
                {{ character.name.charAt(0).toUpperCase() }}
            </div>
        </div>

        <!-- Drag preview: destination highlight + avatar following the pointer -->
        <template v-if="drag?.active">
            <div
                v-if="dragCell"
                class="pointer-events-none absolute rounded-md bg-amber-400/25 ring-2 ring-amber-400"
                :style="{
                    left: `${dragCell.col * cellSize}px`,
                    top: `${dragCell.row * cellSize}px`,
                    width: `${cellSize}px`,
                    height: `${cellSize}px`,
                }"
            />
            <img
                v-if="characterById.get(drag.characterId)?.avatarUrl"
                :src="characterById.get(drag.characterId)!.avatarUrl!"
                alt=""
                class="pointer-events-none absolute -translate-x-1/2 -translate-y-1/2 rounded-full object-cover shadow-2xl ring-2 ring-amber-400"
                :style="{
                    left: `${drag.x}px`,
                    top: `${drag.y}px`,
                    width: `${cellSize * 0.84}px`,
                    height: `${cellSize * 0.84}px`,
                }"
            >
            <div
                v-else
                class="pointer-events-none absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-gray-700 font-bold text-white shadow-2xl ring-2 ring-amber-400"
                :style="{
                    left: `${drag.x}px`,
                    top: `${drag.y}px`,
                    width: `${cellSize * 0.84}px`,
                    height: `${cellSize * 0.84}px`,
                }"
            >
                {{ characterById.get(drag.characterId)?.name.charAt(0).toUpperCase() }}
            </div>
        </template>

        <!-- Selection wheel -->
        <Transition name="wheel">
            <div
                v-if="target && interactive"
                class="absolute inset-0 z-10 cursor-default"
                @click.stop="target = null"
            >
                <div
                    class="absolute rounded-md ring-2 ring-amber-400"
                    :style="{
                        left: `${target.col * cellSize}px`,
                        top: `${target.row * cellSize}px`,
                        width: `${cellSize}px`,
                        height: `${cellSize}px`,
                    }"
                />
                <div
                    class="absolute"
                    :style="{ left: `${wheelCenter.x}px`, top: `${wheelCenter.y}px` }"
                >
                    <div
                        class="absolute -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/60 ring-1 ring-white/20"
                        :style="{ width: `${wheelRadius * 2 + WHEEL_AVATAR + 16}px`, height: `${wheelRadius * 2 + WHEEL_AVATAR + 16}px` }"
                    />
                    <button
                        v-for="{ character, x, y } in wheelItems"
                        :key="character.id"
                        type="button"
                        :title="character.name"
                        class="absolute flex -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col items-center transition-transform hover:scale-110"
                        :style="{ left: `${x}px`, top: `${y}px` }"
                        @click.stop="pick(character)"
                    >
                        <img
                            v-if="character.avatarUrl"
                            :src="character.avatarUrl"
                            :alt="character.name"
                            class="rounded-full object-cover shadow-lg ring-2 ring-white/70 hover:ring-amber-400"
                            :style="{ width: `${WHEEL_AVATAR}px`, height: `${WHEEL_AVATAR}px` }"
                        >
                        <span
                            v-else
                            class="flex items-center justify-center rounded-full bg-gray-700 font-bold text-white shadow-lg ring-2 ring-white/70 hover:ring-amber-400"
                            :style="{ width: `${WHEEL_AVATAR}px`, height: `${WHEEL_AVATAR}px` }"
                        >
                            {{ character.name.charAt(0).toUpperCase() }}
                        </span>
                        <span class="mt-0.5 max-w-20 truncate rounded bg-black/70 px-1 text-[10px] text-gray-100">
                            {{ character.name }}
                        </span>
                    </button>
                    <button
                        v-if="tokenAtTarget"
                        type="button"
                        title="Remove token"
                        class="absolute flex size-10 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-red-600 text-white shadow-lg hover:bg-red-500"
                        @click.stop="removeAtTarget"
                    >
                        <UIcon
                            name="i-heroicons-trash"
                            class="size-5"
                        />
                    </button>
                </div>
            </div>
        </Transition>
    </div>
</template>

<style scoped>
.wheel-enter-active,
.wheel-leave-active {
    transition: opacity 0.15s ease;
}
.wheel-enter-from,
.wheel-leave-to {
    opacity: 0;
}
</style>
