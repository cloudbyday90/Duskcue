<!--
  Duskcue — Self-hosted media streaming server
  Copyright (C) 2026-2026 Duskcue Contributors
  Licensed under AGPL-3.0. See LICENSE for details.
-->
<script>
    import { onMount } from 'svelte';
    import { m } from '#lib/paraglide/messages.js';

    let { request, onanswer } = $props();
    let dialog;
    let keep;

    onMount(() => {
        const node = dialog;
        const owner = request;
        const closed = () => onanswer(owner, false);
        node.addEventListener('close', closed);
        try {
            node.showModal();
            keep.focus();
        } catch {
            closed();
        }
        return () => {
            node.removeEventListener('close', closed);
            node.close();
        };
    });

    function answer(approved) {
        if (!dialog.open) return;
        const owner = request;
        dialog.close();
        onanswer(owner, approved);
    }
</script>

<dialog bind:this={dialog} aria-labelledby="live-tv-confirm-title" aria-describedby="live-tv-confirm-copy"
    oncancel={(event) => { event.preventDefault(); answer(false); }}>
    <h2 id="live-tv-confirm-title">{m.iptv_manage_confirmation()}</h2>
    <p id="live-tv-confirm-copy">{request.text}</p>
    <div class="actions">
        <button class="secondary-action" type="button" bind:this={keep} onclick={() => answer(false)}>{m.iptv_manage_keep()}</button>
        <button class="primary-action" type="button" onclick={() => answer(true)}>{request.label}</button>
    </div>
</dialog>

<style>
    dialog { max-width: min(34rem, calc(100vw - 2rem)); padding: 1.5rem; background: var(--color-bg-elevated); color: var(--color-text-primary); border: 1px solid var(--color-border); border-radius: var(--radius-sm); }
    dialog::backdrop { background: rgb(0 0 0 / 65%); }
    dialog p { margin-block: 1rem; }
</style>
