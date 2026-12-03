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
    if (!props.interactive) return;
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
        class="absolute inset-0 z-20"
        :class="interactive ? 'cursor-pointer' : 'pointer-events-none'"
        @click="onGridClick"
    >
        <div
            v-for="{ token, character } in placed"
            :key="character.id"
            class="pointer-events-none absolute flex items-center justify-center"
            :style="{
                left: `${token.col * cellSize}px`,
                top: `${token.row * cellSize}px`,
                width: `${cellSize}px`,
                height: `${cellSize}px`,
            }"
        >
            <img
                v-if="character.avatarUrl"
                :src="character.avatarUrl"
                :alt="character.name"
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
