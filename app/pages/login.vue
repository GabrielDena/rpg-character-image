<script setup lang="ts">
definePageMeta({ layout: false });

const { signIn } = useAuth();

const showPassword = ref(false);
const submitting = ref(false);
const error = ref<string | null>(null);

// Read the values from the form itself rather than v-model: password managers (Bitwarden etc.)
// can autofill inputs without firing the input events v-model relies on.
async function submit(e: Event) {
    if (submitting.value) return;
    const fd = new FormData(e.target as HTMLFormElement);
    const email = String(fd.get('email') ?? '').trim();
    const password = String(fd.get('password') ?? '');
    if (!email || !password) {
        error.value = 'Enter your email and password';
        return;
    }
    submitting.value = true;
    error.value = null;
    try {
        await signIn(email, password);
        await navigateTo('/');
    } catch (e: unknown) {
        const message = e instanceof Error ? e.message : '';
        error.value = /invalid login credentials/i.test(message)
            ? 'Incorrect email or password'
            : message || 'Could not sign in';
    } finally {
        submitting.value = false;
    }
}
</script>

<template>
    <div class="relative flex min-h-dvh flex-col items-center justify-center bg-gray-950 px-6">
        <form
            class="w-full max-w-xs space-y-4"
            @submit.prevent="submit"
        >
            <div class="text-center">
                <h1 class="text-lg font-semibold text-gray-100">RPG Displayer</h1>
                <p class="mt-1 text-sm text-gray-500">Sign in to continue</p>
            </div>
            <UInput
                name="email"
                type="email"
                placeholder="Email"
                autocomplete="username"
                size="lg"
                class="w-full"
                :disabled="submitting"
                autofocus
            />
            <UInput
                name="password"
                :type="showPassword ? 'text' : 'password'"
                placeholder="Password"
                autocomplete="current-password"
                size="lg"
                class="w-full"
                :disabled="submitting"
            >
                <template #trailing>
                    <UButton
                        variant="link"
                        color="neutral"
                        size="xs"
                        :icon="showPassword ? 'i-heroicons-eye-slash' : 'i-heroicons-eye'"
                        :padded="false"
                        @click="void (showPassword = !showPassword)"
                    />
                </template>
            </UInput>
            <p
                v-if="error"
                class="text-center text-sm text-red-400"
            >
                {{ error }}
            </p>
            <UButton
                type="submit"
                block
                size="lg"
                :loading="submitting"
            >
                Sign in
            </UButton>
        </form>
    </div>
</template>
