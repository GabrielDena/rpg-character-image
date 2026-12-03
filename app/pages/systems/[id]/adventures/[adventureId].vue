<script setup lang="ts">
import type { Adventure, CharacterGroup, Location } from '#shared/types/models';

const route = useRoute();
const systemId = String(route.params.id);
const adventureId = String(route.params.adventureId);

const adventure = ref<Adventure | null>(null);
const loading = ref(false);
const fetchError = ref<string | null>(null);
const activeTab = ref<'characters' | 'groups' | 'locations' | 'backgrounds' | 'items' | 'tiles'>('characters');

const locations = ref<Location[]>([]);
const locationsLoading = ref(false);

const groups = ref<CharacterGroup[]>([]);

const tabs = [
    { key: 'characters' as const, label: 'Characters', icon: 'i-heroicons-user-group' },
    { key: 'groups' as const, label: 'Groups', icon: 'i-heroicons-tag' },
    { key: 'locations' as const, label: 'Locations', icon: 'i-heroicons-map-pin' },
    { key: 'backgrounds' as const, label: 'Backgrounds', icon: 'i-heroicons-photo' },
    { key: 'items' as const, label: 'Items', icon: 'i-heroicons-archive-box' },
    { key: 'tiles' as const, label: 'Tiles', icon: 'i-heroicons-squares-2x2' },
];

async function fetchAdventure() {
    loading.value = true;
    fetchError.value = null;
    try {
        const { adventure: data } = await $fetch<{ adventure: Adventure }>(`/api/adventures/${adventureId}`);
        adventure.value = data;
    } catch (e: unknown) {
        fetchError.value = e instanceof Error ? e.message : 'Could not load adventure';
    } finally {
        loading.value = false;
    }
}

async function fetchLocations() {
    locationsLoading.value = true;
    try {
        const { locations: rows } = await $fetch<{ locations: Location[] }>('/api/locations', {
            query: { adventureId },
        });
        locations.value = rows;
    } finally {
        locationsLoading.value = false;
    }
}

async function fetchGroups() {
    try {
        const { groups: rows } = await $fetch<{ groups: CharacterGroup[] }>('/api/character-groups', {
            query: { adventureId },
        });
        groups.value = rows;
    } catch {
        // non-fatal
    }
}

function onLocationAdded(location: Location) {
    locations.value.push(location);
}

function onLocationUpdated(location: Location) {
    const idx = locations.value.findIndex((l) => l.id === location.id);
    if (idx !== -1) locations.value[idx] = location;
}

function onLocationDeleted(id: string) {
    locations.value = locations.value.filter((l) => l.id !== id);
}

function onGroupAdded(group: CharacterGroup) {
    if (!groups.value.some((g) => g.id === group.id)) groups.value.push(group);
}

function onGroupUpdated(group: CharacterGroup) {
    const idx = groups.value.findIndex((g) => g.id === group.id);
    if (idx !== -1) groups.value[idx] = group;
}

function onGroupDeleted(id: string) {
    groups.value = groups.value.filter((g) => g.id !== id);
}

onMounted(() => {
    fetchAdventure();
    fetchLocations();
    fetchGroups();
});
</script>

<template>
    <div class="flex h-full flex-col">
        <!-- Header -->
        <div class="shrink-0 border-b border-gray-800 bg-gray-900 px-4 py-3">
            <div class="flex items-center gap-2">
                <UButton
                    variant="ghost"
                    color="neutral"
                    size="sm"
                    icon="i-heroicons-chevron-left"
                    :padded="false"
                    :to="`/systems/${systemId}`"
                />
                <h1 class="min-w-0 flex-1 truncate text-base font-semibold text-gray-100">
                    <USkeleton
                        v-if="loading"
                        class="h-5 w-40"
                    />
                    <span v-else>{{ adventure?.name }}</span>
                </h1>
            </div>
        </div>

        <!-- Tabs -->
        <div class="flex shrink-0 gap-1 overflow-x-auto border-b border-gray-800 bg-gray-900 px-3">
            <button
                v-for="tab in tabs"
                :key="tab.key"
                class="flex shrink-0 items-center gap-1.5 px-3 py-2.5 text-sm font-medium whitespace-nowrap transition-colors"
                :class="
                    activeTab === tab.key
                        ? 'border-b-2 border-violet-500 text-gray-100'
                        : 'text-gray-500 hover:text-gray-400'
                "
                @click="void (activeTab = tab.key)"
            >
                <UIcon
                    :name="tab.icon"
                    class="size-4"
                />
                {{ tab.label }}
            </button>
        </div>

        <!-- Content -->
        <div class="min-h-0 flex-1 overflow-y-auto">
            <div
                v-if="fetchError"
                class="p-4"
            >
                <UAlert
                    icon="i-heroicons-exclamation-triangle"
                    color="error"
                    variant="soft"
                    title="Could not load adventure"
                    :description="fetchError"
                    :actions="[{ label: 'Retry', leadingIcon: 'i-heroicons-arrow-path', onClick: fetchAdventure }]"
                />
            </div>

            <template v-else>
                <AdventureCharactersTab
                    v-show="activeTab === 'characters'"
                    :adventure-id="adventureId"
                    :system-id="systemId"
                    :playbook-label="adventure?.playbookLabel ?? null"
                    :groups="groups"
                    @group-added="onGroupAdded"
                    @characters-changed="fetchGroups"
                />
                <AdventureGroupsTab
                    v-show="activeTab === 'groups'"
                    :adventure-id="adventureId"
                    :groups="groups"
                    @group-added="onGroupAdded"
                    @group-updated="onGroupUpdated"
                    @group-deleted="onGroupDeleted"
                />
                <AdventureLocationsTab
                    v-show="activeTab === 'locations'"
                    :adventure-id="adventureId"
                    :system-id="systemId"
                    :locations="locations"
                    :loading="locationsLoading"
                    @location-added="onLocationAdded"
                    @location-updated="onLocationUpdated"
                    @location-deleted="onLocationDeleted"
                />
                <AdventureBackgroundsTab
                    v-show="activeTab === 'backgrounds'"
                    :adventure-id="adventureId"
                    :system-id="systemId"
                    :locations="locations"
                />
                <AdventureItemsTab
                    v-show="activeTab === 'items'"
                    :adventure-id="adventureId"
                    :system-id="systemId"
                />
                <AdventureTilesTab
                    v-show="activeTab === 'tiles'"
                    :adventure-id="adventureId"
                    :system-id="systemId"
                />
            </template>
        </div>
    </div>
</template>

