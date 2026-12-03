<script setup lang="ts">
import type { Tile } from '#shared/types/models';

const props = defineProps<{
    open: boolean;
    adventureId: string;
    systemId: string;
    tile?: Tile | null;
}>();

const emit = defineEmits<{
    'update:open': [value: boolean];
    created: [];
    updated: [];
    deleted: [];
}>();

const isEditing = computed(() => !!props.tile);

const toast = useToast();

const formName = ref('');
const formSection = ref('');
const selectedFile = ref<File | null>(null);
const previewUrl = ref<string | null>(null);
const fileInputRef = ref<HTMLInputElement>();
const saving = ref(false);
const saveError = ref<string | null>(null);
const showDeleteConfirm = ref(false);
const deleting = ref(false);

/** A new tile needs an image; an existing one keeps its own unless replaced. */
const canSave = computed(() => !!formName.value.trim() && (isEditing.value || !!selectedFile.value));

function revokePreview() {
    if (previewUrl.value?.startsWith('blob:')) URL.revokeObjectURL(previewUrl.value);
}

watch(
    () => props.open,
    (val) => {
        if (!val) return;
        saveError.value = null;
        selectedFile.value = null;
        revokePreview();
        formName.value = props.tile?.name ?? '';
        formSection.value = props.tile?.section ?? '';
        previewUrl.value = props.tile?.url ?? null;
    }
);

onBeforeUnmount(revokePreview);

function handleFileSelect(e: Event) {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    revokePreview();
    selectedFile.value = file;
    previewUrl.value = URL.createObjectURL(file);
    input.value = '';
}

async function save() {
    if (!canSave.value) return;

    saving.value = true;
    saveError.value = null;

    try {
        const fd = new FormData();
        fd.append('name', formName.value.trim());
        fd.append('section', formSection.value.trim());
        if (selectedFile.value) fd.append('file', selectedFile.value);

        if (isEditing.value) {
            await $fetch(`/api/tiles/${props.tile!.id}`, { method: 'PATCH', body: fd });
            emit('updated');
        } else {
            fd.append('adventureId', props.adventureId);
            fd.append('systemId', props.systemId);
            await $fetch('/api/tiles', { method: 'POST', body: fd });
            emit('created');
        }

        toast.add({
            title: isEditing.value ? 'Tile updated' : 'Tile created',
            color: 'success',
            icon: 'i-heroicons-check-circle',
        });
        emit('update:open', false);
    } catch (e: unknown) {
        saveError.value =
            (e as { data?: { message?: string } })?.data?.message ??
            (e instanceof Error ? e.message : 'Something went wrong');
    } finally {
        saving.value = false;
    }
}

async function confirmDelete() {
    if (!props.tile) return;
    deleting.value = true;
    try {
        await $fetch(`/api/tiles/${props.tile.id}`, { method: 'DELETE' });
        emit('deleted');
        emit('update:open', false);
        toast.add({ title: 'Tile deleted', color: 'success', icon: 'i-heroicons-check-circle' });
    } catch {
        toast.add({ title: 'Failed to delete tile', color: 'error' });
    } finally {
        deleting.value = false;
        showDeleteConfirm.value = false;
    }
}
</script>

<template>
    <UModal
        :open="open"
        :title="isEditing ? 'Edit Tile' : 'New Tile'"
        :ui="{ content: 'sm:max-w-lg' }"
        :content="{ onOpenAutoFocus: (e: Event) => e.preventDefault() }"
        @update:open="emit('update:open', $event)"
    >
        <template #body>
            <div class="space-y-5">
                <!-- Image -->
                <UFormField
                    label="Image"
                    required
                >
                    <div class="flex items-start gap-4">
                        <div
                            class="relative h-32 w-32 shrink-0 cursor-pointer overflow-hidden rounded-xl border-2 border-dashed border-gray-700 bg-gray-950 transition-colors hover:border-violet-500"
                            @click="fileInputRef?.click()"
                        >
                            <img
                                v-if="previewUrl"
                                :src="previewUrl"
                                alt="Tile image"
                                class="size-full object-contain"
                            >
                            <div
                                v-else
                                class="flex size-full items-center justify-center"
                            >
                                <UIcon
                                    name="i-heroicons-photo"
                                    class="size-8 text-gray-600"
                                />
                            </div>
                        </div>
                        <div class="space-y-2 pt-1">
                            <UButton
                                size="sm"
                                color="neutral"
                                variant="outline"
                                leading-icon="i-heroicons-arrow-up-tray"
                                @click="fileInputRef?.click()"
                            >
                                {{ previewUrl ? 'Replace' : 'Upload image' }}
                            </UButton>
                        </div>
                        <input
                            ref="fileInputRef"
                            type="file"
                            accept="image/*"
                            class="hidden"
                            @change="handleFileSelect"
                        >
                    </div>
                </UFormField>

                <!-- Name -->
                <UFormField
                    label="Name"
                    required
                >
                    <UInput
                        v-model="formName"
                        placeholder="e.g. Collapsed Corridor"
                        :maxlength="255"
                        :ui="{ root: 'w-full' }"
                    />
                </UFormField>

                <!-- Section -->
                <UFormField
                    label="Section"
                    hint="Optional"
                >
                    <UInput
                        v-model="formSection"
                        placeholder="e.g. A2"
                        :maxlength="20"
                        :ui="{ root: 'w-full' }"
                    />
                </UFormField>

                <p
                    v-if="saveError"
                    class="text-sm text-red-400"
                >
                    {{ saveError }}
                </p>
            </div>
        </template>

        <template #footer>
            <div class="flex w-full items-center justify-between gap-2">
                <UButton
                    v-if="isEditing"
                    color="error"
                    variant="ghost"
                    leading-icon="i-heroicons-trash"
                    @click="void (showDeleteConfirm = true)"
                >
                    Delete
                </UButton>
                <div
                    v-else
                    class="flex-1"
                />
                <div class="flex gap-2">
                    <UButton
                        color="neutral"
                        variant="ghost"
                        @click="emit('update:open', false)"
                    >
                        Cancel
                    </UButton>
                    <UButton
                        :loading="saving"
                        :disabled="!canSave"
                        @click="save"
                    >
                        {{ isEditing ? 'Save' : 'Create' }}
                    </UButton>
                </div>
            </div>
        </template>
    </UModal>

    <UModal
        :open="showDeleteConfirm"
        title="Delete Tile"
        :ui="{ content: 'sm:max-w-sm' }"
        :content="{ onOpenAutoFocus: (e: Event) => e.preventDefault() }"
        @update:open="(val) => void (showDeleteConfirm = val)"
    >
        <template #body>
            <p class="text-sm text-gray-300">
                Are you sure you want to delete
                <span class="font-medium text-gray-100">{{ props.tile?.name }}</span>? This action
                cannot be undone.
            </p>
        </template>
        <template #footer>
            <div class="flex justify-end gap-2">
                <UButton
                    color="neutral"
                    variant="ghost"
                    :disabled="deleting"
                    @click="void (showDeleteConfirm = false)"
                >
                    Cancel
                </UButton>
                <UButton
                    color="error"
                    :loading="deleting"
                    @click="confirmDelete"
                >
                    Delete
                </UButton>
            </div>
        </template>
    </UModal>
</template>
