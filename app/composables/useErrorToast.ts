/** Returns a function that shows an error toast with the message of a caught value. */
export function useErrorToast() {
    const toast = useToast();
    return (title: string, e: unknown) =>
        toast.add({
            title,
            color: 'error',
            description: e instanceof Error ? e.message : 'Unknown error',
        });
}
