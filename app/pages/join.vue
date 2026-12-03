<script setup lang="ts">
import type { CharacterWithUrl } from '~/types/character';

definePageMeta({ layout: false });

const route = useRoute();
const { room, join, restore, leave } = usePlayer();

// ── Code entry ──────────────────────────────────────────────────────────────────
const code = ref(typeof route.query.code === 'string' ? route.query.code.toUpperCase() : '');
const joining = ref(false);
const joinError = ref<string | null>(null);
const restoring = ref(true);

async function submitCode() {
    const value = code.value.trim();
    if (!value || joining.value) return;
    joining.value = true;
    joinError.value = null;
    try {
        await join(value);
        await fetchCharacters();
    } catch (e: unknown) {
        const status = (e as { statusCode?: number; status?: number }).statusCode ?? (e as { status?: number }).status;
        joinError.value =
            status === 404 ? 'No open room with that code' : status === 429 ? 'Too many attempts, try again later' : 'Could not join the room';
    } finally {
        joining.value = false;
    }
}

// ── Characters ──────────────────────────────────────────────────────────────────
const characters = ref<CharacterWithUrl[]>([]);
const loadingCharacters = ref(false);
const loadedOnce = ref(false);
const showEditor = ref(false);

type PlayerTab = 'profile' | 'inventory';
const tabs: { value: PlayerTab; label: string; icon: string; activeIcon: string }[] = [
    { value: 'profile', label: 'Profile', icon: 'i-heroicons-user', activeIcon: 'i-heroicons-user-solid' },
    { value: 'inventory', label: 'Inventory', icon: 'i-heroicons-archive-box', activeIcon: 'i-heroicons-archive-box-solid' },
];

// The chosen character and tab live in the URL, so the phone's back button returns to the list and a reload keeps the place.
const router = useRouter();
const selectedId = computed(() => (typeof route.query.character === 'string' ? route.query.character : null));
const activeTab = computed<PlayerTab>(() => (route.query.tab === 'inventory' ? 'inventory' : 'profile'));
// Always the freshest copy from the list, so live edits show up on the profile.
const selected = computed(() => characters.value.find((c) => c.id === selectedId.value) ?? null);

async function fetchCharacters() {
    loadingCharacters.value = true;
    try {
        const data = await $fetch<{ characters: CharacterWithUrl[] }>('/api/characters');
        characters.value = data.characters;
        loadedOnce.value = true;
    } catch {
        // A 401 (room closed) is handled globally by sending the player back to the code screen.
    } finally {
        loadingCharacters.value = false;
    }
}

function openCharacter(character: CharacterWithUrl) {
    void router.push({ query: { character: character.id } });
}

function backToList() {
    showEditor.value = false;
    // Step back when we came from the list, so the history doesn't fill up with character pages.
    if (window.history.state?.back?.startsWith('/join') && !String(window.history.state.back).includes('character=')) router.back();
    else void router.replace({ query: {} });
}

function setTab(tab: PlayerTab) {
    if (tab !== activeTab.value) void router.replace({ query: { ...route.query, tab: tab === 'profile' ? undefined : tab } });
}

// The character went away (deleted, made an NPC) or the link is stale: back to the list.
watch([selectedId, selected, loadedOnce], () => {
    if (selectedId.value && loadedOnce.value && !selected.value) void router.replace({ query: {} });
});

function leaveRoom() {
    leave();
    characters.value = [];
    loadedOnce.value = false;
    showEditor.value = false;
    void router.replace({ query: {} });
}

// Live updates: any character change pushed over the sync socket refreshes the list.
// The editor copies the character when it opens, so a refresh never overwrites what the player is typing.
const store = useAppStore();
watch(
    () => store.displayStateVersion,
    () => {
        if (room.value) void fetchCharacters();
    }
);

onMounted(async () => {
    if (await restore()) await fetchCharacters();
    restoring.value = false;
});
</script>

<template>
    <div class="relative flex min-h-dvh flex-col bg-gray-950 text-gray-100">
        <div
            v-if="restoring"
            class="flex flex-1 items-center justify-center"
        >
            <UIcon
                name="i-heroicons-arrow-path"
                class="size-6 animate-spin text-gray-600"
            />
        </div>

        <!-- Enter a room code -->
        <form
            v-else-if="!room"
            class="mx-auto flex w-full max-w-xs flex-1 flex-col justify-center space-y-4 px-6"
            @submit.prevent="submitCode"
        >
            <div class="text-center">
                <h1 class="text-lg font-semibold">Join a room</h1>
                <p class="mt-1 text-sm text-gray-500">Enter the code your DM shows on their screen</p>
            </div>
            <UInput
                v-model="code"
                name="code"
                placeholder="ROOM CODE"
                size="xl"
                class="w-full"
                :ui="{ base: 'text-center font-mono text-2xl tracking-[0.3em] uppercase' }"
                maxlength="8"
                autocomplete="off"
                autocapitalize="characters"
                autocorrect="off"
                spellcheck="false"
                :disabled="joining"
            />
            <p
                v-if="joinError"
                class="text-center text-sm text-red-400"
            >
                {{ joinError }}
            </p>
            <UButton
                type="submit"
                block
                size="lg"
                :loading="joining"
            >
                Join
            </UButton>
        </form>

        <!-- A character: profile and inventory -->
        <template v-else-if="selected">
            <header class="sticky top-0 z-10 flex shrink-0 items-center gap-2 border-b border-gray-800 bg-gray-900 px-2 py-2">
                <UButton
                    color="neutral"
                    variant="ghost"
                    icon="i-heroicons-chevron-left"
                    aria-label="Back to characters"
                    @click="backToList"
                />
                <img
                    v-if="selected.avatarUrl"
                    :src="selected.avatarUrl"
                    :alt="selected.name"
                    class="size-8 shrink-0 rounded-full object-cover"
                >
                <div class="min-w-0 flex-1">
                    <h1 class="truncate text-sm font-semibold">{{ selected.name }}</h1>
                    <p class="truncate text-xs text-gray-500">{{ room.adventureName }}</p>
                </div>
            </header>

            <main class="flex-1 overflow-y-auto pb-[calc(4rem+env(safe-area-inset-bottom))]">
                <PlayerProfile
                    v-if="activeTab === 'profile'"
                    :character="selected"
                    :playbook-label="room.playbookLabel"
                    @edit="showEditor = true"
                />
                <PlayerInventory
                    v-else
                    :character-id="selected.id"
                />
            </main>

            <nav class="fixed inset-x-0 bottom-0 z-20 border-t border-gray-800 bg-gray-900 pb-[env(safe-area-inset-bottom)]">
                <div class="flex h-16 items-stretch">
                    <button
                        v-for="tab in tabs"
                        :key="tab.value"
                        class="flex flex-1 flex-col items-center justify-center gap-1 transition-colors"
                        :class="activeTab === tab.value ? 'text-white' : 'text-gray-500 active:text-gray-400'"
                        :aria-current="activeTab === tab.value ? 'page' : undefined"
                        @click="setTab(tab.value)"
                    >
                        <div
                            class="flex items-center justify-center rounded-xl px-4 py-1 transition-colors"
                            :class="activeTab === tab.value ? 'bg-gray-800' : ''"
                        >
                            <UIcon
                                :name="activeTab === tab.value ? tab.activeIcon : tab.icon"
                                class="size-5"
                            />
                        </div>
                        <span class="text-[11px] font-medium tracking-wide">{{ tab.label }}</span>
                    </button>
                </div>
            </nav>

            <CharacterCreateModal
                v-model:open="showEditor"
                player-mode
                :character="selected"
                :adventure-id="room.adventureId"
                :system-id="room.systemId"
                :playbook-label="room.playbookLabel"
                @updated="fetchCharacters"
            />
        </template>

        <!-- Pick a character -->
        <template v-else>
            <header class="flex shrink-0 items-center justify-between gap-3 border-b border-gray-800 bg-gray-900 px-4 py-3">
                <div class="min-w-0">
                    <h1 class="truncate text-base font-semibold">{{ room.adventureName }}</h1>
                    <p class="font-mono text-xs tracking-widest text-gray-500">{{ room.code }}</p>
                </div>
                <UButton
                    color="neutral"
                    variant="ghost"
                    size="sm"
                    leading-icon="i-heroicons-arrow-right-start-on-rectangle"
                    @click="leaveRoom"
                >
                    Leave
                </UButton>
            </header>

            <main class="flex-1 overflow-y-auto p-3">
                <p class="px-1 pb-2 text-xs font-semibold tracking-widest text-gray-500 uppercase">
                    Choose your character
                </p>

                <div
                    v-if="(loadingCharacters && !characters.length) || (selectedId && !loadedOnce)"
                    class="space-y-2"
                >
                    <USkeleton
                        v-for="n in 3"
                        :key="n"
                        class="h-16 w-full rounded-xl"
                    />
                </div>

                <p
                    v-else-if="!characters.length"
                    class="py-16 text-center text-sm text-gray-500"
                >
                    No player characters in this adventure yet
                </p>

                <ul
                    v-else
                    class="space-y-2"
                >
                    <li
                        v-for="character in characters"
                        :key="character.id"
                    >
                        <button
                            class="flex w-full items-center gap-3 rounded-xl border border-gray-800 bg-gray-900 p-3 text-left transition-colors active:bg-gray-800"
                            @click="openCharacter(character)"
                        >
                            <img
                                v-if="character.avatarUrl"
                                :src="character.avatarUrl"
                                :alt="character.name"
                                class="size-12 shrink-0 rounded-full object-cover"
                            >
                            <div
                                v-else
                                class="flex size-12 shrink-0 items-center justify-center rounded-full bg-gray-800 text-gray-500"
                            >
                                <UIcon
                                    name="i-heroicons-user"
                                    class="size-6"
                                />
                            </div>
                            <div class="min-w-0 flex-1">
                                <p class="truncate text-sm font-medium text-gray-100">{{ character.name }}</p>
                                <p
                                    v-if="character.playbook"
                                    class="truncate text-xs text-gray-500"
                                >
                                    {{ character.playbook }}
                                </p>
                            </div>
                            <UIcon
                                name="i-heroicons-chevron-right"
                                class="size-4 shrink-0 text-gray-600"
                            />
                        </button>
                    </li>
                </ul>
            </main>
        </template>
    </div>
</template>
