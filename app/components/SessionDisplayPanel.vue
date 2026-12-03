<script setup lang="ts">
const props = defineProps<{
    galleryFitMode: 'cover' | 'contain';
    savingFitMode: boolean;
    bgFitMode: 'cover' | 'contain';
    savingBgFitMode: boolean;
    displayMode: 'scene' | 'table';
    tableShape: 'round' | 'square' | 'rectangle';
    tableSeats: number;
    tableSideSeats: number;
    savingTableConfig: boolean;
    showCharacters: boolean;
    savingShowCharacters: boolean;
    showItems: boolean;
    savingShowItems: boolean;
    activeItemCount: number;
    showTrackingCards: boolean;
    savingShowTrackingCards: boolean;
    trackingCardsScale: number;
    savingTrackingCardsScale: boolean;
    showGrid: boolean;
    savingShowGrid: boolean;
    gridColumns: number;
}>();

const emit = defineEmits<{
    toggleFitMode: [];
    toggleBgFitMode: [];
    setScene: [];
    setTable: [config: { shape: 'round' | 'square' | 'rectangle'; seats: number; sideSeats: number }];
    toggleShowCharacters: [];
    toggleShowItems: [];
    openItems: [];
    openInventory: [];
    toggleShowTrackingCards: [];
    increaseTrackingCardsScale: [];
    decreaseTrackingCardsScale: [];
    toggleGrid: [];
    cycleGridSize: [];
}>();

const showTableModal = ref(false);

const gridSizeLabel = computed(
    () => `Grid size: ${GRID_SIZES.find((s) => s.columns === props.gridColumns)?.label ?? props.gridColumns}`
);

function toggleMode() {
    if (props.displayMode === 'table') emit('setScene');
    else emit('setTable', { shape: props.tableShape, seats: props.tableSeats, sideSeats: props.tableSideSeats });
}

function openTableModal() {
    showTableModal.value = true;
}

function onTableConfirm(config: { shape: 'round' | 'square' | 'rectangle'; seats: number; sideSeats: number }) {
    emit('setTable', config);
}
</script>

<template>
    <SessionCard title="Display">
        <div class="grid h-full grid-cols-4 divide-x divide-gray-800">
            <!-- Items -->
            <section class="flex flex-col gap-1 p-3">
                <h3 class="mb-1 text-xs font-semibold tracking-widest text-gray-500 uppercase">Items</h3>
                <UButton
                    size="sm"
                    color="neutral"
                    variant="ghost"
                    :icon="props.showItems ? 'i-heroicons-eye-slash' : 'i-heroicons-eye'"
                    :label="props.showItems ? 'Hide' : 'Show'"
                    :loading="props.savingShowItems"
                    class="w-full justify-start"
                    @click="emit('toggleShowItems')"
                />
                <UButton
                    size="sm"
                    color="neutral"
                    variant="ghost"
                    icon="i-heroicons-archive-box"
                    :label="props.activeItemCount ? `Manage (${props.activeItemCount})` : 'Manage'"
                    class="w-full justify-start"
                    @click="emit('openItems')"
                />
                <UButton
                    size="sm"
                    color="neutral"
                    variant="ghost"
                    icon="i-heroicons-user-group"
                    label="Inventory"
                    class="w-full justify-start"
                    @click="emit('openInventory')"
                />
            </section>

            <!-- Cards -->
            <section class="flex flex-col gap-1 p-3">
                <h3 class="mb-1 text-xs font-semibold tracking-widest text-gray-500 uppercase">Cards</h3>
                <UButton
                    size="sm"
                    color="neutral"
                    variant="ghost"
                    :icon="props.showTrackingCards ? 'i-heroicons-eye-slash' : 'i-heroicons-eye'"
                    :label="props.showTrackingCards ? 'Hide' : 'Show'"
                    :loading="props.savingShowTrackingCards"
                    class="w-full justify-start"
                    @click="emit('toggleShowTrackingCards')"
                />
                <UButton
                    size="sm"
                    color="neutral"
                    variant="ghost"
                    icon="i-heroicons-plus"
                    label="Larger"
                    :loading="props.savingTrackingCardsScale"
                    :disabled="props.trackingCardsScale >= 5"
                    class="w-full justify-start"
                    @click="emit('increaseTrackingCardsScale')"
                />
                <UButton
                    size="sm"
                    color="neutral"
                    variant="ghost"
                    icon="i-heroicons-minus"
                    label="Smaller"
                    :loading="props.savingTrackingCardsScale"
                    :disabled="props.trackingCardsScale <= 3"
                    class="w-full justify-start"
                    @click="emit('decreaseTrackingCardsScale')"
                />
            </section>

            <!-- Display -->
            <section class="flex flex-col gap-1 p-3">
                <h3 class="mb-1 text-xs font-semibold tracking-widest text-gray-500 uppercase">Display</h3>
                <UButton
                    size="sm"
                    color="neutral"
                    variant="ghost"
                    :icon="
                        props.galleryFitMode === 'cover'
                            ? 'i-heroicons-arrows-pointing-out'
                            : 'i-heroicons-arrows-pointing-in'
                    "
                    :label="props.galleryFitMode === 'cover' ? 'Show Full' : 'Zoom Fill'"
                    :loading="props.savingFitMode"
                    class="w-full justify-start"
                    @click="emit('toggleFitMode')"
                />
                <UButton
                    size="sm"
                    color="neutral"
                    variant="ghost"
                    :icon="props.bgFitMode === 'cover' ? 'i-heroicons-photo' : 'i-heroicons-arrows-pointing-in'"
                    :label="props.bgFitMode === 'cover' ? 'BG: Fit' : 'BG: Fill'"
                    :loading="props.savingBgFitMode"
                    class="w-full justify-start"
                    @click="emit('toggleBgFitMode')"
                />
            </section>

            <!-- Grid & Table -->
            <section class="flex flex-col gap-1 p-3">
                <h3 class="mb-1 text-xs font-semibold tracking-widest text-gray-500 uppercase">Grid & Table</h3>
                <UButton
                    size="sm"
                    color="neutral"
                    :variant="props.showGrid ? 'soft' : 'ghost'"
                    icon="i-heroicons-squares-2x2"
                    :label="props.showGrid ? 'Hide Grid' : 'Show Grid'"
                    :loading="props.savingShowGrid"
                    class="w-full justify-start"
                    @click="emit('toggleGrid')"
                />
                <UButton
                    size="sm"
                    color="neutral"
                    variant="ghost"
                    icon="i-heroicons-arrows-pointing-out"
                    :label="gridSizeLabel"
                    :loading="props.savingShowGrid"
                    :disabled="!props.showGrid"
                    class="w-full justify-start"
                    @click="emit('cycleGridSize')"
                />
                <!-- Switch mode directly; the table keeps its last configuration -->
                <UButton
                    size="sm"
                    color="neutral"
                    variant="ghost"
                    :icon="props.displayMode === 'scene' ? 'i-heroicons-table-cells' : 'i-heroicons-photo'"
                    :label="props.displayMode === 'scene' ? 'Table' : 'Scene'"
                    :loading="props.savingTableConfig"
                    class="w-full justify-start"
                    @click="toggleMode"
                />
                <UButton
                    size="sm"
                    color="neutral"
                    variant="ghost"
                    icon="i-heroicons-cog-6-tooth"
                    label="Configure table"
                    class="w-full justify-start"
                    @click="openTableModal"
                />
            </section>
        </div>
    </SessionCard>

    <TableConfigModal
        :open="showTableModal"
        :shape="props.tableShape"
        :seats="props.tableSeats"
        :side-seats="props.tableSideSeats"
        @update:open="(val) => { showTableModal = val }"
        @confirm="onTableConfirm"
    />
</template>

