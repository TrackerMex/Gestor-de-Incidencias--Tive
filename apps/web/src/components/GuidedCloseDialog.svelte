<script lang="ts">
  import { tick, untrack } from 'svelte';
  import { ApiError, postResolve, type ActionReceipt, type SessionUser } from '@/lib/api.ts';
  import { formatMxDateTime } from '@/lib/format-mx.ts';
  import { canResolve, CloseDraft, closeOutcomes, resolutionError, resolveFocus } from '@/lib/guided-close.ts';
  import type { IncidentSummary } from '@/lib/types.ts';

  let {
    open,
    incident,
    actor,
    initialChecked,
    focusFallback,
    onClose,
    onResolved,
    onConflict,
  }: {
    open: boolean;
    incident: IncidentSummary;
    actor: Pick<SessionUser, 'id' | 'role'> | null;
    initialChecked?: readonly boolean[];
    focusFallback?: () => HTMLElement | null;
    onClose: () => void;
    onResolved: (receipt: ActionReceipt) => void;
    onConflict: () => Promise<void> | void;
  } = $props();

  const id = $props.id();
  let dialog = $state<HTMLDialogElement>();
  let title = $state<HTMLHeadingElement>();
  let notesField = $state<HTMLTextAreaElement>();
  let outcomeGroup = $state<HTMLFieldSetElement>();
  let opener: HTMLElement | null = null;
  let draft = new CloseDraft();
  let owner = $state<string | null>(null);
  let result = $state<string>(closeOutcomes[0].value);
  let notes = $state('');
  let marked = $state<boolean[]>([]);
  let busy = $state(false);
  let fieldError = $state<'result' | 'notes' | null>(null);
  let error = $state<string | null>(null);
  const scope = $derived(actor === null ? null : `${actor.id}:${incident.id}`);
  let allowed = $derived(canResolve(actor?.role ?? null, incident.status));
  const doneCount = $derived(incident.protocolSteps.filter((_, i) => marked[i] === true).length);

  function reset(): void {
    draft = new CloseDraft();
    result = closeOutcomes[0].value;
    notes = '';
    marked = [...(initialChecked ?? [])];
    fieldError = null;
    error = null;
  }

  $effect(() => {
    const currentScope = scope;
    untrack(() => {
      if (owner === currentScope) return;
      if (owner !== null && open) {
        hide(false);
        onClose();
      }
      owner = currentScope;
      busy = false;
      reset();
    });
  });

  function restoreFocus(): void {
    const trigger = opener;
    opener = null;
    void tick().then(() => {
      if (scope === null) return; // El diálogo de sesión toma el foco.
      resolveFocus(trigger, focusFallback)?.focus();
    });
  }

  function hide(restore: boolean): void {
    if (!dialog?.open) return;
    dialog.close();
    if (restore) restoreFocus();
    else opener = null;
  }

  $effect(() => {
    const element = dialog;
    const wantsOpen = open;
    const permitted = allowed;
    const visibleScope = scope;
    if (element === undefined) return;
    if (!wantsOpen || visibleScope === null) {
      hide(visibleScope !== null);
      if (wantsOpen && visibleScope === null) onClose();
      return;
    }
    if (!element.open && permitted) {
      opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
      element.showModal();
      title?.focus();
    }
  });

  function keepTabInside(event: KeyboardEvent): void {
    if (event.key !== 'Tab' || !dialog?.open) return;
    const controls = [
      ...dialog.querySelectorAll<HTMLElement>('button:enabled, input:enabled, textarea:enabled'),
    ].filter((control) => !(control instanceof HTMLInputElement && control.type === 'radio') || control.checked);
    const first = controls[0];
    const last = controls.at(-1);
    if (first === undefined || last === undefined) return;
    const focused = document.activeElement;
    if (!controls.some((control) => control === focused) || (event.shiftKey ? focused === first : focused === last)) {
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  }

  function dismiss(): void {
    hide(true);
    if (!busy && error === null) reset();
    onClose();
  }

  async function submit(event: SubmitEvent): Promise<void> {
    event.preventDefault();
    const currentScope = scope;
    const currentStatus = incident.status;
    if (currentScope === null || !allowed || busy || currentStatus === 'resolved') return;
    draft.result = result;
    draft.notes = notes;
    draft.marked = marked;
    const prepared = draft.prepare(currentStatus, incident.protocolSteps.length);
    fieldError = prepared.error ?? null;
    error = null;
    if (prepared.request === undefined) {
      if (fieldError === 'notes') notesField?.focus();
      else outcomeGroup?.querySelector<HTMLInputElement>('input')?.focus();
      return;
    }
    const submittedDraft = draft;
    busy = true;
    let receipt: ActionReceipt;
    try {
      receipt = await postResolve(incident.id, prepared.request);
    } catch (reason) {
      if (scope !== currentScope || draft !== submittedDraft) return;
      const status = reason instanceof ApiError ? reason.status : undefined;
      if (status !== undefined && status < 500) draft.finish();
      error = resolutionError(status);
      try {
        if (status === 401) {
          hide(false);
          onClose();
        } else if (status === 409) {
          try {
            await onConflict();
          } catch {
            if (scope === currentScope && draft === submittedDraft) {
              error = 'No se pudo actualizar el estado. Tus campos se conservaron.';
            }
          }
        }
      } finally {
        if (scope === currentScope && draft === submittedDraft) busy = false;
      }
      return;
    }
    if (scope !== currentScope || draft !== submittedDraft) return;
    busy = false;
    hide(true);
    reset();
    onClose();
    onResolved(receipt);
  }
</script>

{#if actor !== null}
  <dialog
    bind:this={dialog}
    aria-labelledby={`${id}-title`}
    onkeydown={keepTabInside}
    oncancel={(event) => {
      event.preventDefault();
      dismiss();
    }}
  >
    <form novalidate onsubmit={submit}>
      <header>
        <h2 id={`${id}-title`} bind:this={title} tabindex="-1">Resolver incidencia</h2>
        <p class="mono">
          {incident.alertId ?? incident.id} · {incident.alertType ?? 'Tipo no disponible'} · {incident.deviceId}
          · <time datetime={incident.openedAt}>{formatMxDateTime(incident.openedAt)}</time> · Hora de México
        </p>
      </header>

      <fieldset disabled={busy || !allowed}>
        <legend>1 · Protocolo</legend>
        {#if incident.protocolSteps.length === 0}
          <p>Protocolo no disponible</p>
        {:else}
          <p>{doneCount} de {incident.protocolSteps.length} pasos</p>
          {#each incident.protocolSteps as step, index}
            <label class="step">
              <input
                type="checkbox"
                checked={marked[index] ?? false}
                onchange={(event) => {
                  marked[index] = event.currentTarget.checked;
                }}
              />
              {step}
            </label>
          {/each}
          {#if doneCount < incident.protocolSteps.length}
            <p class="note" role="status"
              >{doneCount + 1 === incident.protocolSteps.length
                ? 'Queda un paso pendiente'
                : `Quedan ${incident.protocolSteps.length - doneCount} pasos pendientes`}. Puedes continuar con la
              resolución.</p
            >
          {/if}
        {/if}
      </fieldset>

      <fieldset
        bind:this={outcomeGroup}
        disabled={busy || !allowed}
        aria-describedby={fieldError === 'result' ? `${id}-result-error` : undefined}
      >
        <legend>2 · Resultado de la atención</legend>
        <div class="options">
          {#each closeOutcomes as outcome (outcome.value)}
            <label class:selected={result === outcome.value}>
              <input type="radio" name={`${id}-outcome`} value={outcome.value} bind:group={result} required />
              <span><strong>{outcome.label}</strong><small>{outcome.hint}</small></span>
            </label>
          {/each}
        </div>
        {#if fieldError === 'result'}<p id={`${id}-result-error`} role="alert">Selecciona un resultado.</p>{/if}
      </fieldset>

      <div class="notes">
        <label for={`${id}-notes`}>3 · Notas de cierre (obligatorias)</label>
        <textarea
          id={`${id}-notes`}
          bind:this={notesField}
          bind:value={notes}
          rows="4"
          required
          disabled={busy || !allowed}
          aria-invalid={fieldError === 'notes'}
          aria-describedby={fieldError === 'notes' ? `${id}-notes-hint ${id}-notes-error` : `${id}-notes-hint`}
        ></textarea>
        <p id={`${id}-notes-hint`}>Las notas se guardan solo en la bitácora de este sistema.</p>
        {#if fieldError === 'notes'}<p id={`${id}-notes-error`} role="alert">Escribe las notas de cierre.</p>{/if}
      </div>

      {#if !allowed}<p role="status">Esta incidencia ya está resuelta.</p>{/if}
      {#if error !== null}<p class="failure" role="alert">{error}</p>{/if}
      <footer>
        <p>Al confirmar se guarda la resolución local. La sincronización con Tive se muestra por separado.</p>
        <div class="controls">
          <button type="button" onclick={dismiss}>Cancelar</button>
          <button type="submit" class="primary" disabled={busy || !allowed}
            >{busy ? 'Confirmando…' : 'Confirmar resolución'}</button
          >
        </div>
      </footer>
    </form>
  </dialog>
{/if}

<style>
  dialog {
    margin: auto;
    box-sizing: border-box;
    inline-size: min(48rem, calc(100% - 1rem));
    max-block-size: calc(100dvh - 1rem);
    overflow: auto;
    background: var(--panel);
    color: var(--text);
    border: 1px solid var(--line2);
    border-radius: 8px;
    padding: 0;
  }
  dialog::backdrop {
    background: var(--backdrop);
  }
  form {
    display: grid;
    gap: 1rem;
    padding: clamp(0.9rem, 3vw, 1.5rem);
    min-width: 0;
  }
  h2 {
    font-size: 1.125rem;
    font-weight: 600;
    line-height: 1.5rem;
    margin: 0 0 0.35rem;
    overflow-wrap: anywhere;
  }
  p,
  legend {
    margin: 0;
  }
  header p,
  small,
  .notes p,
  footer p {
    color: var(--muted);
  }
  header p {
    overflow-wrap: anywhere;
    font-size: 0.8125rem;
  }
  fieldset {
    min-inline-size: 0;
    border: 0;
    padding: 0;
    margin: 0;
  }
  legend,
  .notes label {
    font-size: 1.125rem;
    font-weight: 600;
    line-height: 1.5rem;
    margin-block-end: 0.4rem;
  }
  .step {
    display: flex;
    gap: 0.55rem;
    align-items: center;
    padding: 0.5rem;
    border-bottom: 1px solid var(--line);
    min-height: 44px;
    box-sizing: border-box;
  }
  .options {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.5rem;
  }
  .options label {
    display: flex;
    align-items: flex-start;
    gap: 0.45rem;
    padding: 0.65rem;
    border: 1px solid var(--line2);
    background: var(--panel2);
    border-radius: 6px;
    min-height: 44px;
    transition:
      background-color 120ms ease-out,
      border-color 120ms ease-out;
  }
  .options label:hover {
    background: var(--hover);
  }
  .options label.selected {
    border-color: var(--accent);
  }
  small {
    display: block;
    margin-block-start: 0.15rem;
  }
  input {
    accent-color: var(--accent);
    flex: none;
    width: 20px;
    height: 20px;
  }
  input[type='checkbox'],
  input[type='radio'] {
    min-width: 20px;
    min-height: 20px;
  }
  .notes {
    display: grid;
    gap: 0.35rem;
  }
  textarea {
    box-sizing: border-box;
    width: 100%;
    min-width: 0;
    padding: 0.65rem;
    border-radius: 6px;
    background: var(--panel2);
    border: 1px solid var(--line2);
    color: var(--text);
    font: inherit;
    transition:
      border-color 140ms ease-out,
      background-color 140ms ease-out;
  }
  textarea:hover {
    border-color: var(--line2);
    background: var(--hover);
  }
  .note,
  .failure {
    padding: 0.5rem;
    background: var(--panel2);
    border-inline-start: 0.25rem solid var(--accent);
    overflow-wrap: anywhere;
  }
  footer {
    display: flex;
    justify-content: space-between;
    gap: 0.6rem;
    align-items: center;
    flex-wrap: wrap;
  }
  .controls {
    display: flex;
    gap: 0.5rem;
    flex-wrap: wrap;
    margin-inline-start: auto;
  }
  button {
    border: 1px solid var(--line2);
    padding: 0.45rem 0.7rem;
    min-block-size: 44px;
    min-inline-size: 44px;
    border-radius: 6px;
    background: transparent;
    color: var(--text);
    font: inherit;
    cursor: pointer;
    transition:
      background-color 120ms ease-out,
      border-color 120ms ease-out;
  }
  button:hover {
    background: var(--hover);
  }
  button:active {
    transform: translateY(1px) scale(0.985);
    transition-duration: 90ms;
  }
  button.primary {
    background: var(--accent);
    color: var(--on-accent, white);
    border-color: transparent;
  }
  button.primary:hover {
    filter: brightness(1.08);
  }
  button:disabled {
    opacity: 0.65;
  }
  @media (max-width: 480px) {
    .options {
      grid-template-columns: minmax(0, 1fr);
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .options label,
    textarea,
    button {
      transition: none;
    }
    button:active {
      transform: none;
    }
  }
</style>
