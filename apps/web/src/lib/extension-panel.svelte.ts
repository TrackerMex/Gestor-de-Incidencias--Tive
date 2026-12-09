import { RefreshQueue } from './refresh-queue.ts';

export function extensionPanel<T>() {
  const state = $state<{ value: T | null; loading: boolean; error: boolean }>({
    value: null,
    loading: false,
    error: false,
  });
  const queue = new RefreshQueue<T>(
    (value) => {
      state.value = value;
      state.error = false;
      state.loading = false;
    },
    () => {
      state.loading = false;
      state.error = true;
    },
  );
  return {
    state,
    refresh(load: (signal: AbortSignal) => Promise<T>) {
      queue.refresh(async (signal) => {
        state.loading = true;
        return load(signal);
      });
    },
    reset() {
      queue.dispose();
      state.value = null;
      state.loading = false;
      state.error = false;
    },
    dispose: () => queue.dispose(),
  };
}
