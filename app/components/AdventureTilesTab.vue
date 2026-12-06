<script setup lang="ts">
import type { Tile } from '#shared/types/models';

const props = defineProps<{
    adventureId: string;
    systemId: string;
}>();

const toast = useToast();

const list = ref<Tile[]>([]);
const loading = ref(false);
const search = ref('');
const MIN_COLUMNS = 2;
const MAX_COLUMNS = 10;
const DEFAULT_COLUMNS = 6;
const columns = ref(DEFAULT_COLUMNS);
const gridStyle = computed(() => ({
    gridTemplateColumns: `repeat(${columns.value}, minmax(0, 1fr))`,
}));
const showModal = ref(false);
const editingTile = ref<Tile | null>(null);

// "A2" before "A10"; tiles without a section go last.
const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' });

const filtered = computed(() => {
    const q = search.value.trim().toLowerCase();
    const result = q
        ? list.value.filter(
              (t) => t.name.toLowerCase().includes(q) || (t.section ?? '').toLowerCase().includes(q)
          )
        : list.value;
    return [...result].sort((a, b) => {
        if (!a.section !== !b.section) return a.section ? -1 : 1;
        return collator.compare(a.section ?? '', b.section ?? '') || collator.compare(a.name, b.name);
    });
});

async function fetchTiles() {
    loading.value = true;
    try {
        const { tiles } = await $fetch<{ tiles: Tile[] }>('/api/tiles', {
            query: { adventureId: props.adventureId },
        });
        list.value = tiles;
    } catch (e: unknown) {
        toast.add({
            title: 'Failed to load tiles',
            color: 'error',
            description: e instanceof Error ? e.message : 'Unknown error',
        });
    } finally {
        loading.value = false;
    }
}

function openCreate() {
    editingTile.value = null;
    showModal.value = true;
}

function openEdit(tile: Tile) {
    editingTile.value = tile;
    showModal.value = true;
}

onMounted(fetchTiles);
</script>

<template>
    <div>
        <div class="sticky top-0 z-10 space-y-2 bg-gray-900 p-4 pb-2">
            <div class="flex items-center justify-between">
                <p class="text-xs text-gray-500">
                    {{ filtered.length }} tile{{ filtered.length !== 1 ? 's' : '' }}
                </p>
                <div class="flex items-center gap-2">
                    <div class="flex items-center gap-1">
                        <UButton
                            size="xs"
                            color="neutral"
                            variant="ghost"
                            icon="i-heroicons-magnifying-glass-minus"
                            title="Smaller (more per row)"
                            :disabled="columns >= MAX_COLUMNS"
                            @click="void (columns++)"
                        />
                        <UButton
                            size="xs"
                            color="neutral"
                            variant="ghost"
                            icon="i-heroicons-arrow-path"
                            title="Reset size"
                            :disabled="columns === DEFAULT_COLUMNS"
                            @click="void (columns = DEFAULT_COLUMNS)"
                        />
                        <UButton
                            size="xs"
                            color="neutral"
                            variant="ghost"
                            icon="i-heroicons-magnifying-glass-plus"
                            title="Larger (fewer per row)"
                            :disabled="columns <= MIN_COLUMNS"
                            @click="void (columns--)"
                        />
                    </div>
                    <UButton
                        size="sm"
                        leading-icon="i-heroicons-plus"
                        @click="openCreate"
                    >
                        New Tile
                    </UButton>
                </div>
            </div>
            <UInput
                v-model="search"
                placeholder="Search by name or section…"
                leading-icon="i-heroicons-magnifying-glass"
                size="sm"
                :ui="{ root: 'w-full' }"
            />
        </div>

        <div
            v-if="loading"
            class="grid gap-2 p-4"
            :style="gridStyle"
        >
            <USkeleton
                v-for="n in 12"
                :key="n"
                class="aspect-square w-full rounded-xl"
            />
        </div>

        <div
            v-else-if="!list.length"
            class="flex flex-col items-center justify-center gap-4 px-6 py-20"
        >
            <UIcon
                name="i-heroicons-squares-2x2"
                class="size-12 text-gray-700"
            />
            <div class="text-center">
                <p class="text-sm font-medium text-gray-400">No tiles yet</p>
                <p class="mt-1 text-xs text-gray-600">Add map tiles to lay on the tactical grid</p>
            </div>
            <UButton
                leading-icon="i-heroicons-plus"
                @click="openCreate"
            >
                New Tile
            </UButton>
        </div>

        <p
            v-else-if="!filtered.length"
            class="px-4 py-8 text-center text-sm text-gray-500"
        >
            No tiles match the search
        </p>

        <div
            v-else
            class="grid gap-2 p-4"
            :style="gridStyle"
        >
            <button
                v-for="tile in filtered"
                :key="tile.id"
                class="flex flex-col overflow-hidden rounded-lg bg-gray-800 text-left transition-colors hover:bg-gray-750 active:bg-gray-700"
                @click="openEdit(tile)"
            >
                <div class="relative aspect-square w-full bg-gray-950">
                    <img
                        :src="tile.url"
                        :alt="tile.name"
                        class="size-full object-contain"
                    >
                    <span
                        v-if="tile.section"
                        class="absolute top-1 left-1 rounded bg-black/75 px-1 font-mono text-[10px] leading-4 font-semibold text-amber-300"
                    >
                        {{ tile.section }}
                    </span>
                </div>
                <p class="truncate px-1.5 py-1 text-xs font-medium text-gray-100">{{ tile.name }}</p>
            </button>
        </div>

        <TileCreateEditModal
            v-model:open="showModal"
            :adventure-id="adventureId"
            :system-id="systemId"
            :tile="editingTile"
            @created="fetchTiles"
            @updated="fetchTiles"
            @deleted="fetchTiles"
        />
    </div>
</template>
