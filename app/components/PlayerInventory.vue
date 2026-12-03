<script setup lang="ts">
import type { InventoryEntry } from '#shared/types/models';

const props = defineProps<{ characterId: string }>();

const inventory = ref<InventoryEntry[]>([]);
const loading = ref(true);
const failed = ref(false);
const opened = ref<InventoryEntry | null>(null);

const totalCount = computed(() => inventory.value.reduce((sum, e) => sum + e.quantity, 0));

async function fetchInventory() {
    try {
        const data = await $fetch<{ inventory: InventoryEntry[] }>('/api/character-items', {
            query: { characterId: props.characterId },
        });
        inventory.value = data.inventory;
        failed.value = false;
        // Keep an open item in step with the refetch, or close it if it was taken away.
        if (opened.value) opened.value = data.inventory.find((e) => e.id === opened.value!.id) ?? null;
    } catch {
        failed.value = true;
    } finally {
        loading.value = false;
    }
}

watch(
    () => props.characterId,
    () => {
        loading.value = true;
        inventory.value = [];
        opened.value = null;
        void fetchInventory();
    },
    { immediate: true }
);

// Items given, taken or edited (name, image, category) elsewhere show up live.
const store = useAppStore();
watch(
    () => store.contentUpdate,
    (update) => {
        if (update && ['inventory', 'items', 'item-categories'].includes(update.content)) void fetchInventory();
    }
);
</script>

<template>
    <div class="p-3">
        <div class="flex items-baseline justify-between px-1 pb-2">
            <p class="text-xs font-semibold tracking-widest text-gray-500 uppercase">Inventory</p>
            <p
                v-if="inventory.length"
                class="text-xs text-gray-500"
            >
                {{ totalCount }} {{ totalCount === 1 ? 'item' : 'items' }}
            </p>
        </div>

        <div
            v-if="loading"
            class="grid grid-cols-2 gap-2"
        >
            <USkeleton
                v-for="n in 4"
                :key="n"
                class="aspect-square w-full rounded-xl"
            />
        </div>

        <div
            v-else-if="failed && !inventory.length"
            class="flex flex-col items-center gap-3 py-16 text-center"
        >
            <p class="text-sm text-gray-500">Couldn't load your inventory</p>
            <UButton
                color="neutral"
                variant="outline"
                size="sm"
                leading-icon="i-heroicons-arrow-path"
                @click="fetchInventory"
            >
                Try again
            </UButton>
        </div>

        <div
            v-else-if="!inventory.length"
            class="flex flex-col items-center gap-2 py-16 text-center"
        >
            <UIcon
                name="i-heroicons-archive-box"
                class="size-10 text-gray-700"
            />
            <p class="text-sm text-gray-500">Your inventory is empty</p>
            <p class="text-xs text-gray-600">Items your DM gives you will show up here</p>
        </div>

        <ul
            v-else
            class="grid grid-cols-2 gap-2"
        >
            <li
                v-for="entry in inventory"
                :key="entry.id"
            >
                <button
                    class="flex w-full flex-col overflow-hidden rounded-xl border border-gray-800 bg-gray-900 text-left transition-colors active:bg-gray-800"
                    @click="opened = entry"
                >
                    <div class="relative aspect-square w-full bg-gray-800/60">
                        <img
                            v-if="entry.item.url"
                            :src="entry.item.url"
                            :alt="entry.item.name"
                            class="size-full object-contain p-2"
                            loading="lazy"
                        >
                        <div
                            v-else
                            class="flex size-full items-center justify-center text-gray-600"
                        >
                            <UIcon
                                name="i-heroicons-cube"
                                class="size-10"
                            />
                        </div>
                        <span
                            v-if="entry.quantity > 1"
                            class="absolute top-1.5 right-1.5 rounded-full bg-gray-950/80 px-2 py-0.5 text-xs font-semibold text-gray-100"
                        >
                            ×{{ entry.quantity }}
                        </span>
                    </div>
                    <div class="min-w-0 p-2.5">
                        <p class="truncate text-sm font-medium text-gray-100">{{ entry.item.name }}</p>
                        <p
                            v-if="entry.categoryName"
                            class="truncate text-xs text-gray-500"
                        >
                            {{ entry.categoryName }}
                        </p>
                    </div>
                </button>
            </li>
        </ul>

        <UDrawer
            :open="!!opened"
            :title="opened?.item.name"
            :description="opened?.categoryName ?? undefined"
            @update:open="(val) => { if (!val) opened = null; }"
        >
            <template #body>
                <div
                    v-if="opened"
                    class="space-y-4 pb-4"
                >
                    <img
                        v-if="opened.item.url"
                        :src="opened.item.url"
                        :alt="opened.item.name"
                        class="mx-auto max-h-[45dvh] w-full rounded-xl bg-gray-800/60 object-contain p-3"
                    >
                    <p
                        v-if="opened.quantity > 1"
                        class="text-sm text-gray-400"
                    >
                        Quantity: <span class="font-semibold text-gray-100">{{ opened.quantity }}</span>
                    </p>
                    <p
                        v-if="opened.item.description"
                        class="text-sm whitespace-pre-line text-gray-300"
                    >
                        {{ opened.item.description }}
                    </p>
                    <p
                        v-else
                        class="text-sm text-gray-600 italic"
                    >
                        No description
                    </p>
                </div>
            </template>
        </UDrawer>
    </div>
</template>
