<script setup lang="ts">
import { renderSVG } from 'uqr';
import type { PlayerRoom } from '~/composables/usePlayer';

const props = defineProps<{
    /** The DM asked for the QR code: it stays up until they turn it off. */
    pinned?: boolean;
}>();

const open = ref(false);
const visible = computed(() => open.value || !!props.pinned);
const loading = ref(false);
const room = ref<PlayerRoom | null>(null);

const joinHost = computed(() => (import.meta.client ? `${window.location.host}/join` : '/join'));

/** Links straight to the room, so scanning the code skips typing it. */
const qrSrc = computed(() =>
    room.value && import.meta.client
        ? `data:image/svg+xml;utf8,${encodeURIComponent(renderSVG(`${window.location.origin}/join?code=${room.value.code}`, { border: 2, ecc: 'M' }))}`
        : ''
);

async function loadRoom() {
    loading.value = true;
    try {
        room.value = (await $fetch<{ room: PlayerRoom | null }>('/api/rooms/current')).room;
    } catch {
        room.value = null;
    } finally {
        loading.value = false;
    }
}

function toggle() {
    if (open.value) {
        open.value = false;
        return;
    }
    open.value = true;
    void loadRoom();
}

function dismiss() {
    if (!props.pinned) open.value = false;
}

// A pinned overlay may outlive the room it was opened for, so reload whenever it appears.
watch(
    () => props.pinned,
    (pinned) => {
        if (pinned) void loadRoom();
    },
    { immediate: true }
);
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
            v-if="visible"
            class="absolute inset-0 z-[55] flex items-center justify-center bg-black/85"
            :class="pinned ? '' : 'cursor-pointer'"
            @click="dismiss"
        >
            <UIcon
                v-if="loading"
                name="i-heroicons-arrow-path"
                class="size-10 animate-spin text-gray-500"
            />
            <div
                v-else-if="room"
                class="flex max-h-full flex-col items-center px-6 text-center"
            >
                <p class="text-lg tracking-widest text-gray-400 uppercase">Join {{ room.adventureName }}</p>
                <img
                    v-if="qrSrc"
                    :src="qrSrc"
                    :alt="`QR code to join room ${room.code}`"
                    class="mt-5 aspect-square w-[min(45vh,80vw)] rounded-2xl bg-white p-2"
                >
                <p class="mt-5 font-mono text-6xl font-bold tracking-[0.3em] text-violet-300">{{ room.code }}</p>
                <p class="mt-4 text-xl text-gray-300">
                    Scan the code, or open <span class="font-mono text-white">{{ joinHost }}</span>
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
