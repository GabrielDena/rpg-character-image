<script setup lang="ts">
import type { PlayerRoom } from '~/composables/usePlayer';

const props = defineProps<{
    /** The adventure a new room would be opened for (the active one). */
    adventureId: string | null;
}>();

const toast = useToast();
const room = ref<PlayerRoom | null>(null);
const busy = ref(false);

const joinUrl = computed(() => (room.value ? `${window.location.origin}/join?code=${room.value.code}` : ''));

async function fetchRoom() {
    try {
        room.value = (await $fetch<{ room: PlayerRoom | null }>('/api/rooms/current')).room;
    } catch {
        // non-fatal
    }
}

async function openRoom() {
    if (!props.adventureId || busy.value) return;
    busy.value = true;
    try {
        room.value = (await $fetch<{ room: PlayerRoom }>('/api/rooms', {
            method: 'POST',
            body: { adventureId: props.adventureId },
        })).room;
    } catch {
        toast.add({ title: 'Could not open the room', color: 'error' });
    } finally {
        busy.value = false;
    }
}

async function closeRoom() {
    if (!room.value || busy.value) return;
    busy.value = true;
    try {
        await $fetch(`/api/rooms/${room.value.id}`, { method: 'DELETE' });
        room.value = null;
    } catch {
        toast.add({ title: 'Could not close the room', color: 'error' });
    } finally {
        busy.value = false;
    }
}

async function copyLink() {
    try {
        await navigator.clipboard.writeText(joinUrl.value);
        toast.add({ title: 'Join link copied', color: 'success', icon: 'i-heroicons-check-circle' });
    } catch {
        toast.add({ title: 'Could not copy the link', color: 'error' });
    }
}

onMounted(fetchRoom);
</script>

<template>
    <div
        v-if="room"
        class="flex items-center gap-2"
    >
        <div class="text-right leading-tight">
            <p class="text-[10px] tracking-widest text-gray-500 uppercase">
                Room · {{ room.adventureName }}
            </p>
            <p class="font-mono text-base font-semibold tracking-[0.25em] text-violet-300">{{ room.code }}</p>
        </div>
        <UButton
            size="sm"
            color="neutral"
            variant="ghost"
            icon="i-heroicons-clipboard-document"
            aria-label="Copy join link"
            @click="copyLink"
        />
        <UButton
            size="sm"
            color="error"
            variant="soft"
            :loading="busy"
            @click="closeRoom"
        >
            Close room
        </UButton>
    </div>
    <UButton
        v-else
        size="sm"
        leading-icon="i-heroicons-device-phone-mobile"
        :loading="busy"
        :disabled="!adventureId"
        :title="adventureId ? undefined : 'Select an adventure first'"
        @click="openRoom"
    >
        Open room
    </UButton>
</template>
