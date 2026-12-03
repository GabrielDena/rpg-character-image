<script setup lang="ts">
import type { InventoryEntry, Item } from '#shared/types/models';
import type { CharacterWithUrl } from '~/types/character';

const props = defineProps<{
    open: boolean;
    /** The PCs of the active adventure. */
    characters: CharacterWithUrl[];
    allItems: Item[];
}>();

const emit = defineEmits<{ 'update:open': [value: boolean] }>();

const toast = useToast();
const showError = useErrorToast();

const selectedId = ref<string | null>(null);
const selected = computed(() => props.characters.find((c) => c.id === selectedId.value) ?? null);

const inventory = ref<InventoryEntry[]>([]);
const loading = ref(false);
const busyIds = ref<Set<string>>(new Set());
const showPicker = ref(false);
const adding = ref(false);

const ownedIds = computed(() => inventory.value.map((e) => e.itemId));

async function fetchInventory(characterId: string) {
    try {
        const data = await $fetch<{ inventory: InventoryEntry[] }>('/api/character-items', { query: { characterId } });
        // Ignore an answer for a character we've since left.
        if (selectedId.value === characterId) inventory.value = data.inventory;
    } catch (e: unknown) {
        showError('Failed to load inventory', e);
    } finally {
        loading.value = false;
    }
}

function openCharacter(c: CharacterWithUrl) {
    selectedId.value = c.id;
    inventory.value = [];
    loading.value = true;
    void fetchInventory(c.id);
}

function back() {
    selectedId.value = null;
    inventory.value = [];
}

watch(
    () => props.open,
    (val) => {
        if (val) back();
    }
);

// The selected PC may leave the adventure (deleted, or no longer a PC) while the modal is open.
watch(selected, (c) => {
    if (selectedId.value && !c) back();
});

async function addItems(itemIds: string[]) {
    if (!selected.value || !itemIds.length) return;
    adding.value = true;
    try {
        const characterId = selected.value.id;
        await Promise.all(itemIds.map((itemId) => $fetch('/api/character-items', { method: 'POST', body: { characterId, itemId } })));
        toast.add({ title: `Added ${itemIds.length} item${itemIds.length > 1 ? 's' : ''}`, color: 'success', icon: 'i-heroicons-check-circle' });
    } catch (e: unknown) {
        showError('Failed to add items', e);
    } finally {
        adding.value = false;
        if (selected.value) await fetchInventory(selected.value.id);
    }
}

async function mutate(entry: InventoryEntry, request: () => Promise<unknown>, failure: string) {
    if (busyIds.value.has(entry.id)) return;
    busyIds.value = new Set(busyIds.value).add(entry.id);
    try {
        await request();
    } catch (e: unknown) {
        showError(failure, e);
    } finally {
        const next = new Set(busyIds.value);
        next.delete(entry.id);
        busyIds.value = next;
        if (selected.value) await fetchInventory(selected.value.id);
    }
}

const setQuantity = (entry: InventoryEntry, quantity: number) =>
    mutate(entry, () => $fetch(`/api/character-items/${entry.id}`, { method: 'PATCH', body: { quantity } }), 'Failed to update quantity');

const removeEntry = (entry: InventoryEntry) =>
    mutate(entry, () => $fetch(`/api/character-items/${entry.id}`, { method: 'DELETE' }), 'Failed to remove item');
</script>

<template>
    <UModal
        :open="open"
        :title="selected ? selected.name : 'Inventory'"
        :description="selected ? 'Inventory' : 'Pick a character to see and edit what they carry'"
        :ui="{ content: 'sm:max-w-md' }"
        :content="{ onOpenAutoFocus: (e: Event) => e.preventDefault() }"
        @update:open="emit('update:open', $event)"
    >
        <template #body>
            <!-- Characters -->
            <div v-if="!selected">
                <p
                    v-if="!characters.length"
                    class="py-8 text-center text-sm text-gray-500"
                >
                    No player characters in this adventure yet
                </p>
                <ul
                    v-else
                    class="space-y-0.5"
                >
                    <li
                        v-for="c in characters"
                        :key="c.id"
                    >
                        <button
                            class="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-left transition-colors hover:bg-gray-800"
                            @click="openCharacter(c)"
                        >
                            <img
                                v-if="c.avatarUrl"
                                :src="c.avatarUrl"
                                :alt="c.name"
                                class="size-9 shrink-0 rounded-full object-cover"
                            >
                            <div
                                v-else
                                class="flex size-9 shrink-0 items-center justify-center rounded-full bg-gray-800 text-gray-500"
                            >
                                <UIcon
                                    name="i-heroicons-user"
                                    class="size-4"
                                />
                            </div>
                            <div class="min-w-0 flex-1">
                                <p class="truncate text-sm font-medium text-gray-100">{{ c.name }}</p>
                                <p
                                    v-if="c.playbook"
                                    class="truncate text-xs text-gray-500"
                                >
                                    {{ c.playbook }}
                                </p>
                            </div>
                            <UIcon
                                name="i-heroicons-chevron-right"
                                class="size-4 shrink-0 text-gray-600"
                            />
                        </button>
                    </li>
                </ul>
            </div>

            <!-- One character's inventory -->
            <div
                v-else
                class="space-y-3"
            >
                <div class="flex items-center justify-between gap-2">
                    <UButton
                        size="sm"
                        color="neutral"
                        variant="ghost"
                        leading-icon="i-heroicons-chevron-left"
                        @click="back"
                    >
                        Characters
                    </UButton>
                    <UButton
                        size="sm"
                        leading-icon="i-heroicons-plus"
                        :loading="adding"
                        @click="void (showPicker = true)"
                    >
                        Add Item
                    </UButton>
                </div>

                <div
                    v-if="loading"
                    class="space-y-2"
                >
                    <USkeleton
                        v-for="n in 3"
                        :key="n"
                        class="h-12 w-full rounded-xl"
                    />
                </div>

                <p
                    v-else-if="!inventory.length"
                    class="py-8 text-center text-sm text-gray-500"
                >
                    {{ selected.name }} isn't carrying anything yet
                </p>

                <ul
                    v-else
                    class="max-h-80 space-y-0.5 overflow-y-auto"
                >
                    <li
                        v-for="entry in inventory"
                        :key="entry.id"
                        class="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-gray-800"
                    >
                        <div class="size-9 shrink-0 overflow-hidden rounded-lg bg-gray-800">
                            <img
                                v-if="entry.item.url"
                                :src="entry.item.url"
                                :alt="entry.item.name"
                                class="size-full object-cover"
                            >
                            <div
                                v-else
                                class="flex size-full items-center justify-center"
                            >
                                <UIcon
                                    name="i-heroicons-archive-box"
                                    class="size-4 text-gray-500"
                                />
                            </div>
                        </div>
                        <div class="min-w-0 flex-1">
                            <p class="truncate text-sm font-medium text-gray-100">{{ entry.item.name }}</p>
                            <p
                                v-if="entry.categoryName"
                                class="truncate text-xs text-gray-500"
                            >
                                {{ entry.categoryName }}
                            </p>
                        </div>
                        <div class="flex shrink-0 items-center gap-0.5">
                            <UButton
                                size="xs"
                                color="neutral"
                                variant="ghost"
                                icon="i-heroicons-minus"
                                :aria-label="`Fewer ${entry.item.name}`"
                                :disabled="entry.quantity <= 1 || busyIds.has(entry.id)"
                                @click="setQuantity(entry, entry.quantity - 1)"
                            />
                            <span class="w-6 text-center text-sm tabular-nums text-gray-200">{{ entry.quantity }}</span>
                            <UButton
                                size="xs"
                                color="neutral"
                                variant="ghost"
                                icon="i-heroicons-plus"
                                :aria-label="`More ${entry.item.name}`"
                                :disabled="entry.quantity >= 999 || busyIds.has(entry.id)"
                                @click="setQuantity(entry, entry.quantity + 1)"
                            />
                            <UButton
                                size="xs"
                                color="error"
                                variant="ghost"
                                icon="i-heroicons-trash"
                                :aria-label="`Remove ${entry.item.name}`"
                                :disabled="busyIds.has(entry.id)"
                                @click="removeEntry(entry)"
                            />
                        </div>
                    </li>
                </ul>
            </div>

            <ItemPickerModal
                v-model:open="showPicker"
                :title="selected ? `Add Items to ${selected.name}` : 'Add Items'"
                :items="allItems"
                :active-ids="[]"
                :owned-ids="ownedIds"
                @confirm="addItems"
            />
        </template>

        <template #footer>
            <div class="flex w-full justify-end">
                <UButton
                    color="neutral"
                    variant="ghost"
                    @click="emit('update:open', false)"
                >
                    Done
                </UButton>
            </div>
        </template>
    </UModal>
</template>
