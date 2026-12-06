<script setup lang="ts">
import type { DisplayCharacter, DisplayItem, DisplayTile, GridToken, GridTokenKind } from '~/types/display';

type TokenRef = Pick<GridToken, 'kind' | 'refId'>;

/** Anything that can be placed on the grid: characters/items as round tokens, tiles as squares filling the cell. */
interface TokenEntity {
    key: string;
    kind: GridTokenKind;
    refId: string;
    name: string;
    imageUrl: string | null;
    /** Tiles only: further cells, offset from the cell the tile is placed on. */
    extraCells?: { col: number; row: number; url: string }[];
}

const isTile = (t: Pick<GridToken, 'kind'>) => t.kind === 'tile';

const props = defineProps<{
    /** Cell edge in px (container width / columns). */
    cellSize: number;
    containerWidth: number;
    containerHeight: number;
    tokens: GridToken[];
    characters: DisplayCharacter[];
    items: DisplayItem[];
    tiles: DisplayTile[];
    /** Whether empty cells / tokens can be clicked (scene mode only). */
    interactive: boolean;
}>();

const emit = defineEmits<{
    place: [token: GridToken];
    remove: [ref: TokenRef];
    move: [ref: TokenRef, col: number, row: number];
}>();

const WHEEL_AVATAR = 52;
const keyOf = (ref: TokenRef) => `${ref.kind}:${ref.refId}`;

// ── Categories (first wheel level) ──
const categories = computed(() => {
    const toEntities = (
        kind: GridTokenKind,
        list: { id: string; name: string; imageUrl: string | null; extraCells?: TokenEntity['extraCells'] }[]
    ) =>
        list.map<TokenEntity>((e) => ({
            key: `${kind}:${e.id}`,
            kind,
            refId: e.id,
            name: e.name,
            imageUrl: e.imageUrl,
            extraCells: e.extraCells,
        }));
    return [
        {
            kind: 'character' as const,
            label: 'Characters',
            icon: 'i-heroicons-user-group',
            entities: toEntities(
                'character',
                props.characters.map((c) => ({ id: c.id, name: c.name, imageUrl: c.avatarUrl }))
            ),
        },
        {
            kind: 'item' as const,
            label: 'Items',
            icon: 'i-heroicons-archive-box',
            entities: toEntities(
                'item',
                props.items.map((i) => ({ id: i.id, name: i.name, imageUrl: i.url }))
            ),
        },
        {
            kind: 'tile' as const,
            label: 'Tiles',
            icon: 'i-heroicons-squares-2x2',
            entities: toEntities(
                'tile',
                props.tiles.map((t) => ({
                    id: t.id,
                    name: t.section ? `${t.section} · ${t.name}` : t.name,
                    imageUrl: t.url,
                    extraCells: t.images,
                }))
            ),
        },
    ].filter((c) => c.entities.length > 0);
});

const entityByKey = computed(
    () => new Map(categories.value.flatMap((c) => c.entities).map((e) => [e.key, e] as const))
);

/** Every cell a token covers: its own, plus the other cells of a big tile. Each is an offset from the token. */
function footprint(entity: TokenEntity) {
    return [{ col: 0, row: 0, url: entity.imageUrl }, ...(entity.extraCells ?? [])];
}

const placed = computed(() =>
    props.tokens
        .map((token) => ({ token, entity: entityByKey.value.get(keyOf(token)) }))
        .filter((t): t is { token: GridToken; entity: TokenEntity } => !!t.entity)
        // One piece per cell of the footprint, so a big tile puts every image on its own cell.
        .flatMap(({ token, entity }) =>
            footprint(entity).map((cell) => ({
                token,
                entity,
                cell,
                col: token.col + cell.col,
                row: token.row + cell.row,
            }))
        )
        // Hide pieces that no longer fit after a resize or a grid-size change (they come back when they fit).
        .filter(({ col, row }) => cellAt((col + 0.5) * props.cellSize, (row + 0.5) * props.cellSize) !== null)
        // Tiles first so characters and items render on top of them.
        .sort((a, b) => Number(isTile(b.token)) - Number(isTile(a.token)))
);

// ── Wheel ────────────────────────────────────────────────────────────────────
const target = ref<{ col: number; row: number } | null>(null);
/** null = choosing a category; otherwise choosing among that category's entities. */
const activeKind = ref<GridTokenKind | null>(null);

/** What the centre "remove" button takes off the target cell: the character/item on top, else the tile under it. */
const tokenAtTarget = computed(() => {
    if (!target.value) return undefined;
    const { col, row } = target.value;
    const here = props.tokens.filter((t) => {
        const entity = entityByKey.value.get(keyOf(t));
        return !!entity && footprint(entity).some((c) => t.col + c.col === col && t.row + c.row === row);
    });
    return here.find((t) => !isTile(t)) ?? here[0];
});

const wheelOptions = computed(() => {
    if (activeKind.value) {
        const category = categories.value.find((c) => c.kind === activeKind.value);
        return (category?.entities ?? []).map((entity) => ({ type: 'entity' as const, key: entity.key, entity }));
    }
    return categories.value.map((category) => ({ type: 'category' as const, key: category.kind, category }));
});

const wheelRadius = computed(() => Math.max(76, (wheelOptions.value.length * (WHEEL_AVATAR + 8)) / (2 * Math.PI)));

/** Wheel centre: the cell centre, nudged inwards so the whole wheel stays on screen. */
const wheelCenter = computed(() => {
    if (!target.value) return { x: 0, y: 0 };
    const margin = wheelRadius.value + WHEEL_AVATAR / 2 + 16;
    const clamp = (v: number, max: number) => Math.min(Math.max(v, margin), Math.max(margin, max - margin));
    return {
        x: clamp((target.value.col + 0.5) * props.cellSize, props.containerWidth),
        y: clamp((target.value.row + 0.5) * props.cellSize, props.containerHeight),
    };
});

const wheelItems = computed(() =>
    wheelOptions.value.map((option, i) => {
        const angle = (2 * Math.PI * i) / wheelOptions.value.length - Math.PI / 2;
        return { option, x: Math.cos(angle) * wheelRadius.value, y: Math.sin(angle) * wheelRadius.value };
    })
);

function closeWheel() {
    target.value = null;
    activeKind.value = null;
}

function openWheel(cell: { col: number; row: number }) {
    target.value = cell;
    activeKind.value = null;
}

function onGridClick(e: MouseEvent) {
    if (!props.interactive || suppressClick) return;
    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    const cell = cellAt(e.clientX - rect.left, e.clientY - rect.top);
    if (cell) openWheel(cell);
}

function pick(entity: TokenEntity) {
    if (!target.value) return;
    emit('place', { kind: entity.kind, refId: entity.refId, ...target.value });
    closeWheel();
}

function removeAtTarget() {
    if (tokenAtTarget.value) emit('remove', tokenAtTarget.value);
    closeWheel();
}

// ── Drag to move ─────────────────────────────────────────────────────────────
const DRAG_THRESHOLD = 6;
const root = ref<HTMLElement | null>(null);
const drag = ref<{
    ref: TokenRef;
    startX: number;
    startY: number;
    x: number;
    y: number;
    active: boolean;
    /** Which cell of a big tile was grabbed, relative to the tile's own cell. */
    grab: { col: number; row: number };
} | null>(null);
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
/** Cells the dragged token would cover if dropped now (the whole footprint of a big tile). */
const dragCells = computed(() => {
    const cell = dragCell.value;
    const entity = dragEntity.value;
    if (!cell || !entity || !drag.value) return [];
    const { grab } = drag.value;
    return footprint(entity)
        .map((c) => ({ col: cell.col - grab.col + c.col, row: cell.row - grab.row + c.row }))
        .filter((c) => c.col >= 0 && c.row >= 0);
});
const dragEntity = computed(() => (drag.value ? entityByKey.value.get(keyOf(drag.value.ref)) : undefined));

function onTokenDown(e: PointerEvent, token: GridToken, piece: { col: number; row: number }) {
    if (!props.interactive || e.button !== 0) return;
    const { x, y } = localPoint(e);
    drag.value = {
        ref: { kind: token.kind, refId: token.refId },
        startX: x,
        startY: y,
        x,
        y,
        active: false,
        grab: { col: piece.col - token.col, row: piece.row - token.row },
    };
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
    const dropped = cellAt(x, y);
    const origin = props.tokens.find((t) => keyOf(t) === keyOf(d.ref));
    // The grabbed cell lands where it was dropped, so the tile's own cell is shifted back by the grab offset.
    const col = dropped ? dropped.col - d.grab.col : -1;
    const row = dropped ? dropped.row - d.grab.row : -1;
    if (dropped && origin && col >= 0 && row >= 0 && (col !== origin.col || row !== origin.row)) {
        emit('move', d.ref, col, row);
    }
}

// A hidden grid or table mode should never leave a stale wheel.
watch(
    () => props.interactive,
    (v) => {
        if (!v) {
            closeWheel();
            drag.value = null;
        }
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
            v-for="{ token, entity, cell, col, row } in placed"
            :key="`${entity.key}@${cell.col},${cell.row}`"
            class="absolute flex touch-none items-center justify-center"
            :class="[
                interactive ? 'cursor-grab' : 'pointer-events-none',
                isTile(token) ? 'z-0' : 'z-10',
                drag?.active && keyOf(drag.ref) === entity.key ? 'opacity-30' : '',
            ]"
            :style="{
                left: `${col * cellSize}px`,
                top: `${row * cellSize}px`,
                width: `${cellSize}px`,
                height: `${cellSize}px`,
            }"
            @pointerdown="onTokenDown($event, token, { col, row })"
            @pointermove="onTokenMove"
            @pointerup="onTokenUp"
            @pointercancel="drag = null"
        >
            <img
                v-if="isTile(token)"
                :src="cell.url ?? undefined"
                :alt="entity.name"
                draggable="false"
                class="size-full object-cover"
            >
            <img
                v-else-if="entity.imageUrl"
                :src="entity.imageUrl"
                :alt="entity.name"
                draggable="false"
                class="rounded-full object-cover shadow-lg ring-2 ring-white"
                :style="{ width: `${cellSize * 0.84}px`, height: `${cellSize * 0.84}px` }"
            >
            <div
                v-else
                class="flex items-center justify-center rounded-full bg-gray-700 font-bold text-white shadow-lg ring-2 ring-white"
                :style="{ width: `${cellSize * 0.84}px`, height: `${cellSize * 0.84}px` }"
            >
                {{ entity.name.charAt(0).toUpperCase() }}
            </div>
        </div>

        <!-- Drag preview: destination highlight + token following the pointer -->
        <template v-if="drag?.active && dragEntity">
            <div
                v-for="c in dragCells"
                :key="`${c.col},${c.row}`"
                class="pointer-events-none absolute z-20 rounded-md bg-amber-400/25 ring-2 ring-amber-400"
                :style="{
                    left: `${c.col * cellSize}px`,
                    top: `${c.row * cellSize}px`,
                    width: `${cellSize}px`,
                    height: `${cellSize}px`,
                }"
            />
            <img
                v-if="dragEntity.imageUrl"
                :src="dragEntity.imageUrl"
                alt=""
                class="pointer-events-none absolute z-20 -translate-x-1/2 -translate-y-1/2 object-cover shadow-2xl ring-2 ring-amber-400"
                :class="isTile(dragEntity) ? 'rounded-sm' : 'rounded-full'"
                :style="{
                    left: `${drag.x}px`,
                    top: `${drag.y}px`,
                    width: `${cellSize * (isTile(dragEntity) ? 1 : 0.84)}px`,
                    height: `${cellSize * (isTile(dragEntity) ? 1 : 0.84)}px`,
                }"
            >
            <div
                v-else
                class="pointer-events-none absolute z-20 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-gray-700 font-bold text-white shadow-2xl ring-2 ring-amber-400"
                :style="{
                    left: `${drag.x}px`,
                    top: `${drag.y}px`,
                    width: `${cellSize * 0.84}px`,
                    height: `${cellSize * 0.84}px`,
                }"
            >
                {{ dragEntity.name.charAt(0).toUpperCase() }}
            </div>
        </template>

        <!-- Selection wheel: categories first, then that category's options -->
        <Transition name="wheel">
            <div
                v-if="target && interactive"
                class="absolute inset-0 z-30 cursor-default"
                @click.stop="closeWheel"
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
                        v-for="{ option, x, y } in wheelItems"
                        :key="`${activeKind}-${option.key}`"
                        type="button"
                        :title="option.type === 'entity' ? option.entity.name : option.category.label"
                        class="absolute flex -translate-x-1/2 -translate-y-1/2 cursor-pointer flex-col items-center transition-transform hover:scale-110"
                        :style="{ left: `${x}px`, top: `${y}px` }"
                        @click.stop="option.type === 'entity' ? pick(option.entity) : (activeKind = option.category.kind)"
                    >
                        <template v-if="option.type === 'entity'">
                            <img
                                v-if="option.entity.imageUrl"
                                :src="option.entity.imageUrl"
                                :alt="option.entity.name"
                                class="object-cover shadow-lg ring-2 ring-white/70 hover:ring-amber-400"
                                :class="isTile(option.entity) ? 'rounded-md' : 'rounded-full'"
                                :style="{ width: `${WHEEL_AVATAR}px`, height: `${WHEEL_AVATAR}px` }"
                            >
                            <span
                                v-else
                                class="flex items-center justify-center rounded-full bg-gray-700 font-bold text-white shadow-lg ring-2 ring-white/70 hover:ring-amber-400"
                                :style="{ width: `${WHEEL_AVATAR}px`, height: `${WHEEL_AVATAR}px` }"
                            >
                                {{ option.entity.name.charAt(0).toUpperCase() }}
                            </span>
                            <span class="mt-0.5 max-w-20 truncate rounded bg-black/70 px-1 text-[10px] text-gray-100">
                                {{ option.entity.name }}
                            </span>
                        </template>
                        <template v-else>
                            <span
                                class="flex items-center justify-center rounded-full bg-gray-800 text-gray-100 shadow-lg ring-2 ring-white/70 hover:ring-amber-400"
                                :style="{ width: `${WHEEL_AVATAR}px`, height: `${WHEEL_AVATAR}px` }"
                            >
                                <UIcon
                                    :name="option.category.icon"
                                    class="size-6"
                                />
                            </span>
                            <span class="mt-0.5 rounded bg-black/70 px-1 text-[10px] text-gray-100">
                                {{ option.category.label }}
                            </span>
                        </template>
                    </button>

                    <!-- Centre: back (inside a category), otherwise remove (when the cell holds a token) -->
                    <button
                        v-if="activeKind"
                        type="button"
                        title="Back"
                        class="absolute flex size-10 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-gray-700 text-white shadow-lg hover:bg-gray-600"
                        @click.stop="activeKind = null"
                    >
                        <UIcon
                            name="i-heroicons-arrow-uturn-left"
                            class="size-5"
                        />
                    </button>
                    <button
                        v-else-if="tokenAtTarget"
                        type="button"
                        :title="isTile(tokenAtTarget) ? 'Remove tile' : 'Remove token'"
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
