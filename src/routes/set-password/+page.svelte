<script>
  let { data, form } = $props();
</script>

<svelte:head>
  <title>Lag passord | Sender til Svalbard</title>
</svelte:head>

<main class="mx-auto grid min-h-[calc(100vh-73px)] max-w-md place-items-center px-4 py-10">
  <form class="aurora-panel grid w-full gap-5 rounded-lg p-6" method="POST">
    <div>
      <p class="text-sm font-bold uppercase tracking-[0.25em] text-aurora">Velkommen</p>
      <h1 class="mt-3 font-display text-3xl font-bold text-ice">Lag ditt passord</h1>
      <p class="mt-3 text-ice/70">
        Du er invitert som admin med <span class="font-bold text-ice">{data.email}</span>. Velg et passord
        på minst {data.minPasswordLength} tegn. Engangskoden slutter å virke når passordet er lagret.
      </p>
    </div>
    {#if form?.message}
      <div class="rounded border border-rose/40 bg-rose/10 p-3 font-semibold text-rose">{form.message}</div>
    {/if}
    <input type="email" name="username" value={data.email} autocomplete="username" hidden readonly />
    <label class="grid gap-2">
      <span class="font-bold text-ice">Nytt passord</span>
      <input
        class="rounded border border-white/10 bg-white/10 px-4 py-3 outline-none focus:border-aurora"
        name="password"
        type="password"
        minlength={data.minPasswordLength}
        autocomplete="new-password"
        required
      />
    </label>
    <label class="grid gap-2">
      <span class="font-bold text-ice">Gjenta passord</span>
      <input
        class="rounded border border-white/10 bg-white/10 px-4 py-3 outline-none focus:border-aurora"
        name="confirm"
        type="password"
        minlength={data.minPasswordLength}
        autocomplete="new-password"
        required
      />
    </label>
    <button class="rounded bg-aurora px-5 py-3 font-black text-polar hover:bg-ice">Lagre passord og logg inn</button>
  </form>
</main>
