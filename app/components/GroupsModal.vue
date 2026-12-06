<script setup lang="ts">
import type { CharacterGroup } from '#shared/types/models';

const props = defineProps<{
    open: boolean;
    adventureId: string;
    groups: CharacterGroup[];
}>();

const emit = defineEmits<{
    'update:open': [value: boolean];
    'group-added': [group: CharacterGroup];
    'group-updated': [group: CharacterGroup];
    'group-deleted': [id: string];
}>();

const toast = useToast();

const adding = ref(false);
const newName = ref('');
const editingId = ref<string | null>(null);
const editingName = ref('');


async function addGroup() {
    const name = newName.value.trim();
    if (!name) return;
    try {
        const { group } = await $fetch<{ group: CharacterGroup }>('/api/character-groups', {
            method: 'POST',
            body: { name, adventureId: props.adventureId },
        });
        emit('group-added', { ...group, memberIds: [] });
        newName.value = '';
        adding.value = false;
    } catch (e: unknown) {
        toast.add({
            title: 'Failed to add group',
            color: 'error',
            description: e instanceof Error ? e.message : 'Unknown error',
        });
    }
}

function cancelAdd() {
    adding.value = false;
    newName.value = '';
}

function startEdit(x: CharacterGroup) {
    editingId.value = x.id;
    editingName.value = x.name;
}

function cancelEdit() {
    editingId.value = null;
    editingName.value = '';
}

async function saveEdit(x: CharacterGroup) {
    const name = editingName.value.trim();
    if (!name) return;
    try {
        await $fetch(`/api/character-groups/${x.id}`, { method: 'PATCH', body: { name } });
        emit('group-updated', { ...x, name });
        editingId.value = null;
    } catch (e: unknown) {
        toast.add({
            title: 'Rename failed',
            color: 'error',
            description: e instanceof Error ? e.message : 'Unknown error',
        });
    }
}

async function deleteGroup(x: CharacterGroup) {
    try {
        await $fetch(`/api/character-groups/${x.id}`, {
            method: 'DELETE',
        });
        emit('group-deleted', x.id);
        toast.add({ title: 'Group deleted', color: 'success' });
    } catch (e: unknown) {
        toast.add({
            title: 'Delete failed',
            color: 'error',
            description: e instanceof Error ? e.message : 'Unknown error',
        });
    }
}
</script>

<template>
    <UModal
        :open="open"
        title="Manage Groups"
        :ui="{ content: 'sm:max-w-sm' }"
        :content="{ onOpenAutoFocus: (e: Event) => e.preventDefault() }"
        @update:open="emit('update:open', $event)"
    >
        <template #body>
            <div class="space-y-1">
                <div
                    v-if="adding"
                    class="mb-2 flex items-center gap-2"
                >
                    <input
                        v-model="newName"
                        autofocus
                        placeholder="Group name"
                        class="min-w-0 flex-1 rounded-md bg-gray-700 px-2 py-1 text-sm text-gray-100 ring-1 ring-violet-500 outline-none"
                        @keyup.enter="addGroup"
                        @keyup.escape="cancelAdd"
                    >
                    <UButton
                        size="xs"
                        variant="ghost"
                        color="neutral"
                        icon="i-heroicons-check"
                        @click="addGroup"
                    />
                    <UButton
                        size="xs"
                        variant="ghost"
                        color="neutral"
                        icon="i-heroicons-x-mark"
                        @click="cancelAdd"
                    />
                </div>

                <div
                    v-if="!groups.length && !adding"
                    class="py-8 text-center text-sm text-gray-500"
                >
                    No groups yet
                </div>

                <div
                    v-for="x in groups"
                    :key="x.id"
                    class="flex items-center gap-3 rounded-xl px-3 py-2 hover:bg-gray-800"
                >
                    <UIcon
                        name="i-heroicons-tag"
                        class="size-4 shrink-0 text-gray-500"
                    />
                    <div class="min-w-0 flex-1">
                        <input
                            v-if="editingId === x.id"
                            v-model="editingName"
                            autofocus
                            class="w-full rounded-md bg-gray-700 px-2 py-1 text-sm text-gray-100 ring-1 ring-violet-500 outline-none"
                            @keyup.enter="saveEdit(x)"
                            @keyup.escape="cancelEdit"
                            @blur="cancelEdit"
                        >
                        <p
                            v-else
                            class="truncate text-sm text-gray-200"
                        >
                            {{ x.name }}
                        </p>
                    </div>
                    <span
                        v-if="editingId !== x.id"
                        class="shrink-0 text-xs text-gray-600"
                    >
                        {{ (x.memberIds ?? []).length }}
                    </span>
                    <div class="flex shrink-0 items-center gap-1">
                        <template v-if="editingId === x.id">
                            <UButton
                                size="xs"
                                variant="ghost"
                                color="neutral"
                                icon="i-heroicons-check"
                                @mousedown.prevent="saveEdit(x)"
                            />
                            <UButton
                                size="xs"
                                variant="ghost"
                                color="neutral"
                                icon="i-heroicons-x-mark"
                                @mousedown.prevent="cancelEdit"
                            />
                        </template>
                        <template v-else>
                            <UButton
                                size="xs"
                                variant="ghost"
                                color="neutral"
                                icon="i-heroicons-pencil"
                                @click="startEdit(x)"
                            />
                            <UButton
                                size="xs"
                                variant="ghost"
                                color="error"
                                icon="i-heroicons-trash"
                                @click="deleteGroup(x)"
                            />
                        </template>
                    </div>
                </div>
            </div>
        </template>

        <template #footer>
            <div class="flex items-center justify-between">
                <UButton
                    variant="ghost"
                    color="neutral"
                    leading-icon="i-heroicons-plus"
                    size="sm"
                    @click="adding = true; void (newName = '')"
                >
                    Add Group
                </UButton>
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
