<script>
  let { data, form } = $props();
  let copied = $state("");

  /** @param {{ email: string; code: string; expiresAt: string }} invite */
  function inviteEmail(invite) {
    const expires = new Date(invite.expiresAt).toLocaleDateString("no-NO");
    return `Hei!

Du er godkjent som admin på Sender til Svalbard.

1. Gå til ${data.loginUrl}
2. Logg inn med e-posten din (${invite.email}) og bruk denne engangskoden som passord:

   ${invite.code}

3. Du blir så bedt om å lage ditt eget passord.

Koden virker én gang og utløper ${expires}.`;
  }

  /** @param {string} text @param {string} key */
  async function copy(text, key) {
    await navigator.clipboard.writeText(text);
    copied = key;
    setTimeout(() => {
      if (copied === key) copied = "";
    }, 2000);
  }
</script>

<svelte:head>
  <title>Admins | Sender til Svalbard</title>
</svelte:head>

<div class="mb-6">
  <a class="text-sm font-bold text-aurora hover:text-ice" href="/admin"
    >Tilbake</a
  >
  <h2 class="mt-2 font-display text-3xl font-bold text-ice">Admins</h2>
</div>

{#if form?.success}
  <div
    class="mb-6 rounded border border-aurora/40 bg-aurora/10 p-4 font-semibold text-aurora"
  >
    Adminbruker opprettet.
  </div>
{:else if form?.invite}
  <div class="mb-6 rounded border border-aurora/40 bg-aurora/10 p-4">
    <p class="font-semibold text-aurora">
      Invitasjon laget for {form.invite.email}. Kopier koden og send den på e-post.
      Koden vises bare nå.
    </p>
    <div class="mt-3 flex flex-wrap items-center gap-3">
      <code
        class="select-all rounded bg-polar/60 px-4 py-2 font-mono text-xl font-bold tracking-widest text-ice"
        >{form.invite.code}</code
      >
      <button
        type="button"
        class="rounded border border-white/10 px-3 py-2 text-sm font-bold hover:border-aurora hover:text-aurora"
        onclick={() => copy(form.invite.code, "code")}
        >{copied === "code" ? "Kopiert!" : "Kopier kode"}</button
      >
      <button
        type="button"
        class="rounded bg-aurora px-3 py-2 text-sm font-black text-polar hover:bg-ice"
        onclick={() => copy(inviteEmail(form.invite), "email")}
        >{copied === "email" ? "Kopiert!" : "Kopier e-posttekst"}</button
      >
      <a
        class="text-sm font-bold text-aurora hover:text-ice"
        href={`mailto:${form.invite.email}?subject=${encodeURIComponent("Admintilgang på Sender til Svalbard")}&body=${encodeURIComponent(inviteEmail(form.invite))}`}
        >Åpne i e-post</a
      >
    </div>
    <p class="mt-2 text-sm text-ice/60">
      Utløper {new Date(form.invite.expiresAt).toLocaleDateString("no-NO")}.
    </p>
  </div>
{:else if form?.revoked}
  <div
    class="mb-6 rounded border border-rose/40 bg-rose/10 p-4 font-semibold text-rose"
  >
    Invitasjonen er trukket tilbake.
  </div>
{:else if form?.denied}
  <div
    class="mb-6 rounded border border-rose/40 bg-rose/10 p-4 font-semibold text-rose"
  >
    Adminforespørselen er avslått.
  </div>
{:else if form?.message}
  <div
    class="mb-6 rounded border border-rose/40 bg-rose/10 p-4 font-semibold text-rose"
  >
    {form.message}
  </div>
{/if}

<section class="mb-6 aurora-panel rounded-lg p-6">
  <div class="mb-5 flex items-end justify-between gap-4">
    <h3 class="font-display text-2xl font-bold text-ice">
      Vil bidra som admin
    </h3>
    <span class="rounded bg-violet/20 px-3 py-1 text-sm font-bold text-violet"
      >{data.adminRequests.length} venter</span
    >
  </div>
  {#if data.adminRequests.length === 0}
    <p class="text-ice/70">Ingen nye adminforespørsler.</p>
  {:else}
    <div class="grid gap-3">
      {#each data.adminRequests as request (request.id)}
        <div class="rounded border border-white/10 bg-white/[0.04] p-4">
          <div
            class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"
          >
            <div>
              <p class="font-bold text-ice">{request.email}</p>
              {#if request.message}
                <p class="mt-2 text-sm text-ice/70">{request.message}</p>
              {/if}
              <p class="mt-2 text-xs text-ice/50">
                {new Date(request.created_at).toLocaleDateString("no-NO")}
              </p>
            </div>
            <div class="grid gap-2 sm:min-w-64">
              <form class="grid gap-2" method="POST" action="?/approveRequest">
                <input name="id" type="hidden" value={request.id} />
                <button
                  class="rounded bg-aurora px-3 py-2 text-sm font-black text-polar hover:bg-ice"
                  >Godkjenn og lag kode</button
                >
              </form>
              <form method="POST" action="?/denyRequest">
                <input name="id" type="hidden" value={request.id} />
                <button
                  class="w-full rounded border border-white/10 px-3 py-2 text-sm font-bold hover:border-rose hover:text-rose"
                  >Avslå</button
                >
              </form>
            </div>
          </div>
        </div>
      {/each}
    </div>
  {/if}
</section>

{#if data.invites.length > 0}
  <section class="mb-6 aurora-panel rounded-lg p-6">
    <h3 class="font-display text-2xl font-bold text-ice">Sendte invitasjoner</h3>
    <p class="mt-1 text-sm text-ice/60">
      Venter på at mottakeren logger inn og lager passord.
    </p>
    <div class="mt-5 grid gap-3">
      {#each data.invites as invite (invite.id)}
        {const expired = $derived(new Date(invite.expires_at) < new Date())}
        <div
          class="flex flex-col gap-3 rounded border border-white/10 bg-white/[0.04] p-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <p class="font-bold text-ice">{invite.email}</p>
            <p class="mt-1 text-sm {expired ? 'text-rose' : 'text-ice/60'}">
              {expired ? "Utløpt" : "Utløper"}
              {new Date(invite.expires_at).toLocaleDateString("no-NO")}
            </p>
          </div>
          <div class="flex gap-2">
            <form method="POST" action="?/regenerateInvite">
              <input name="id" type="hidden" value={invite.id} />
              <button
                class="rounded border border-white/10 px-3 py-2 text-sm font-bold hover:border-aurora hover:text-aurora"
                >Ny kode</button
              >
            </form>
            <form method="POST" action="?/revokeInvite">
              <input name="id" type="hidden" value={invite.id} />
              <button
                class="rounded border border-white/10 px-3 py-2 text-sm font-bold hover:border-rose hover:text-rose"
                >Trekk tilbake</button
              >
            </form>
          </div>
        </div>
      {/each}
    </div>
  </section>
{/if}

<div class="grid gap-6 lg:grid-cols-[1fr_1fr]">
  <form
    class="aurora-panel grid gap-5 rounded-lg p-6"
    method="POST"
    action="?/create"
  >
    <h3 class="font-display text-2xl font-bold text-ice">Ny admin</h3>
    <label class="grid gap-2">
      <span class="font-bold text-ice">E-post</span>
      <input
        class="rounded border border-white/10 bg-white/10 px-4 py-3 outline-none focus:border-aurora"
        name="email"
        type="email"
        value={form?.email ?? ""}
        required
      />
    </label>
    <label class="grid gap-2">
      <span class="font-bold text-ice"
        >Passord <span
          class="ml-2 text-xs font-semibold uppercase tracking-[0.12em] text-ice/50"
          >valgfritt</span
        ></span
      >
      <input
        class="rounded border border-white/10 bg-white/10 px-4 py-3 outline-none focus:border-aurora"
        name="password"
        type="password"
        minlength="12"
        autocomplete="new-password"
      />
      <span class="text-sm text-ice/60"
        >La feltet stå tomt for å lage en engangskode, så velger den nye adminen
        sitt eget passord.</span
      >
    </label>
    <button
      class="rounded bg-aurora px-5 py-3 font-black text-polar hover:bg-ice"
      >Opprett admin</button
    >
  </form>

  <section class="aurora-panel rounded-lg p-6">
    <h3 class="font-display text-2xl font-bold text-ice">
      Eksisterende admins
    </h3>
    <div class="mt-5 grid gap-3">
      {#each data.users as user (user.id)}
        <div class="rounded border border-white/10 bg-white/[0.04] p-4">
          <div class="flex flex-wrap items-center gap-2">
            <p class="font-bold text-ice">{user.email}</p>
            {#if user.is_superuser}
              <span class="rounded bg-ember/20 px-2 py-0.5 text-xs font-black uppercase tracking-[0.12em] text-ember">Superbruker</span>
            {/if}
          </div>
          <p class="mt-1 text-sm text-ice/60">
            Opprettet {new Date(user.created_at).toLocaleDateString("no-NO")}
          </p>
        </div>
      {/each}
    </div>
  </section>
</div>
