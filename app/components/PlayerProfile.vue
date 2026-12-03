<script setup lang="ts">
import type { CharacterWithUrl } from '~/types/character';

defineProps<{
    character: CharacterWithUrl;
    playbookLabel: string | null;
}>();

const emit = defineEmits<{ edit: [] }>();
</script>

<template>
    <div class="space-y-5 p-4">
        <div class="flex flex-col items-center gap-3 pt-2 text-center">
            <img
                v-if="character.avatarUrl"
                :src="character.avatarUrl"
                :alt="character.name"
                class="size-28 rounded-full object-cover ring-2 ring-gray-800"
            >
            <div
                v-else
                class="flex size-28 items-center justify-center rounded-full bg-gray-800 text-gray-500"
            >
                <UIcon
                    name="i-heroicons-user"
                    class="size-12"
                />
            </div>
            <div class="min-w-0">
                <h2 class="text-xl font-semibold break-words text-gray-100">{{ character.name }}</h2>
                <p
                    v-if="character.playbook"
                    class="text-sm text-gray-400"
                >
                    <span class="text-gray-600">{{ playbookLabel || 'Playbook' }}:</span> {{ character.playbook }}
                </p>
            </div>
        </div>

        <section class="rounded-xl border border-gray-800 bg-gray-900 p-4">
            <p class="pb-2 text-xs font-semibold tracking-widest text-gray-500 uppercase">Description</p>
            <p
                v-if="character.description"
                class="text-sm whitespace-pre-line text-gray-300"
            >
                {{ character.description }}
            </p>
            <p
                v-else
                class="text-sm text-gray-600 italic"
            >
                No description yet
            </p>
        </section>

        <UButton
            block
            size="lg"
            color="neutral"
            variant="outline"
            leading-icon="i-heroicons-pencil-square"
            @click="emit('edit')"
        >
            Edit profile
        </UButton>
    </div>
</template>
