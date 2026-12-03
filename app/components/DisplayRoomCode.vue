<script setup lang="ts">
import type { PlayerRoom } from '~/composables/usePlayer';

const open = ref(false);
const loading = ref(false);
const room = ref<PlayerRoom | null>(null);

const joinHost = computed(() => (import.meta.client ? `${window.location.host}/join` : '/join'));

async function toggle() {
    if (open.value) {
        open.value = false;
        return;
    }
    open.value = true;
    loading.value = true;
    try {
        room.value = (await $fetch<{ room: PlayerRoom | null }>('/api/rooms/current')).room;
    } catch {
        room.value = null;
    } finally {
        loading.value = false;
    }
}
</script>

<template>
    <button
        class="absolute bottom-3 left-3 z-[60] flex size-9 items-center justify-center rounded-full bg-black/50 text-gray-200 opacity-20 transition-opacity hover:opacity-100 focus-visible:opacity-100"
        aria-label="Show room code"
        title="Show room code"
        @click="toggle"
    >
        <UIcon
            name="i-heroicons-device-phone-mobile"
            class="size-5"
        />
    </button>

    <Transition name="room-fade">
        <div
            v-if="open"
            class="absolute inset-0 z-[55] flex cursor-pointer items-center justify-center bg-black/85"
            @click="open = false"
        >
            <UIcon
                v-if="loading"
                name="i-heroicons-arrow-path"
                class="size-10 animate-spin text-gray-500"
            />
            <div
                v-else-if="room"
                class="text-center"
            >
                <p class="text-lg tracking-widest text-gray-400 uppercase">Join {{ room.adventureName }}</p>
                <p class="mt-4 font-mono text-8xl font-bold tracking-[0.3em] text-violet-300">{{ room.code }}</p>
                <p class="mt-6 text-xl text-gray-300">
                    Open <span class="font-mono text-white">{{ joinHost }}</span> on your phone
                </p>
            </div>
            <p
                v-else
                class="text-xl text-gray-400"
            >
                No room is open
            </p>
        </div>
    </Transition>
</template>

<style scoped>
.room-fade-enter-active,
.room-fade-leave-active {
    transition: opacity 0.25s ease;
}
.room-fade-enter-from,
.room-fade-leave-to {
    opacity: 0;
}
</style>
