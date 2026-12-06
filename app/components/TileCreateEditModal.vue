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
/** One cell of the tile's footprint. `file` is set when the image is new or replaced. */
interface Cell {
    col: number;
    row: number;
    url: string;
    file?: File;
}
/** Matches the server's limit. */
const MAX_SPAN = 10;

const cells = ref<Cell[]>([]);
const pendingCell = ref<{ col: number; row: number } | null>(null);
const fileInputRef = ref<HTMLInputElement>();
const saving = ref(false);
const saveError = ref<string | null>(null);
const showDeleteConfirm = ref(false);
const deleting = ref(false);

/** A new tile needs an image; an existing one keeps its own unless replaced. */
const originCell = computed(() => cells.value.find((c) => c.col === 0 && c.row === 0));
const canSave = computed(() => !!formName.value.trim() && !!originCell.value);

const cellAt = (col: number, row: number) => cells.value.find((c) => c.col === col && c.row === row);

/** The cells shown: the footprint plus one spare column and row, capped at MAX_SPAN. */
const gridSize = computed(() => ({
    cols: Math.min(MAX_SPAN, Math.max(0, ...cells.value.map((c) => c.col)) + 2),
    rows: Math.min(MAX_SPAN, Math.max(0, ...cells.value.map((c) => c.row)) + 2),
}));
const gridPositions = computed(() => {
    const out: { col: number; row: number; cell?: Cell; canAdd: boolean }[] = [];
    for (let row = 0; row < gridSize.value.rows; row++) {
        for (let col = 0; col < gridSize.value.cols; col++) {
            const cell = cellAt(col, row);
            // A "+" sits where an image could continue: right of, or below, an existing one.
            const canAdd = !cell && (!!cellAt(col - 1, row) || !!cellAt(col, row - 1));
            out.push({ col, row, cell, canAdd });
        }
    }
    return out;
});

function revokeBlob(url: string) {
    if (url.startsWith('blob:')) URL.revokeObjectURL(url);
}
function revokePreviews() {
    cells.value.forEach((c) => revokeBlob(c.url));
}

watch(
    () => props.open,
    (val) => {
        if (!val) return;
        saveError.value = null;
        revokePreviews();
        formName.value = props.tile?.name ?? '';
        formSection.value = props.tile?.section ?? '';
        cells.value = props.tile
            ? [{ col: 0, row: 0, url: props.tile.url }, ...props.tile.images.map((i) => ({ ...i }))]
            : [];
    }
);

onBeforeUnmount(revokePreviews);

function pickImage(col: number, row: number) {
    pendingCell.value = { col, row };
    fileInputRef.value?.click();
}

function handleFileSelect(e: Event) {
    const input = e.target as HTMLInputElement;
    const file = input.files?.[0];
    const target = pendingCell.value;
    input.value = '';
    pendingCell.value = null;
    if (!file || !target) return;
    const existing = cellAt(target.col, target.row);
    if (existing) revokeBlob(existing.url);
    const next: Cell = { ...target, url: URL.createObjectURL(file), file };
    cells.value = [...cells.value.filter((c) => c !== existing), next];
}

function removeCell(cell: Cell) {
    revokeBlob(cell.url);
    cells.value = cells.value.filter((c) => c !== cell);
}

async function save() {
    if (!canSave.value) return;

    saving.value = true;
    saveError.value = null;

    try {
        const fd = new FormData();
        fd.append('name', formName.value.trim());
        fd.append('section', formSection.value.trim());
        const keep: string[] = [];
        for (const c of cells.value) {
            if (c.col === 0 && c.row === 0) {
                if (c.file) fd.append('file', c.file);
            } else if (c.file) {
                fd.append(`extra-${c.col}-${c.row}`, c.file);
            } else {
                keep.push(`${c.col},${c.row}`);
            }
        }
        if (isEditing.value) fd.append('keep', JSON.stringify(keep));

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
                    <div class="space-y-2">
                        <div class="max-w-full overflow-auto rounded-xl bg-gray-950/50 p-2">
                            <div
                                class="grid w-max gap-1"
                                :style="{
                                    gridTemplateColumns: `repeat(${gridSize.cols}, 5rem)`,
                                    gridAutoRows: '5rem',
                                }"
                            >
                                <template
                                    v-for="pos in gridPositions"
                                    :key="`${pos.col}-${pos.row}`"
                                >
                                    <div
                                        v-if="pos.cell"
                                        class="group relative cursor-pointer overflow-hidden rounded-lg border border-gray-700 bg-gray-950 transition-colors hover:border-violet-500"
                                        title="Replace image"
                                        @click="pickImage(pos.col, pos.row)"
                                    >
                                        <img
                                            :src="pos.cell.url"
                                            alt="Tile image"
                                            class="size-full object-contain"
                                        >
                                        <button
                                            v-if="pos.col || pos.row"
                                            type="button"
                                            title="Remove image"
                                            class="absolute top-0.5 right-0.5 hidden rounded bg-black/70 p-0.5 text-gray-200 group-hover:block hover:text-red-400"
                                            @click.stop="removeCell(pos.cell)"
                                        >
                                            <UIcon
                                                name="i-heroicons-x-mark"
                                                class="block size-4"
                                            />
                                        </button>
                                    </div>
                                    <button
                                        v-else-if="pos.canAdd"
                                        type="button"
                                        title="Add image"
                                        class="flex items-center justify-center rounded-lg border-2 border-dashed border-gray-700 text-gray-500 transition-colors hover:border-violet-500 hover:text-violet-400"
                                        @click="pickImage(pos.col, pos.row)"
                                    >
                                        <UIcon
                                            name="i-heroicons-plus"
                                            class="size-6"
                                        />
                                    </button>
                                    <button
                                        v-else-if="!pos.col && !pos.row"
                                        type="button"
                                        title="Upload image"
                                        class="flex items-center justify-center rounded-lg border-2 border-dashed border-gray-700 bg-gray-950 text-gray-600 transition-colors hover:border-violet-500"
                                        @click="pickImage(0, 0)"
                                    >
                                        <UIcon
                                            name="i-heroicons-photo"
                                            class="size-8"
                                        />
                                    </button>
                                    <div v-else />
                                </template>
                            </div>
                        </div>
                        <p class="text-xs text-gray-500">
                            Use + to add more images for a tile that spans several cells.
                        </p>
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
