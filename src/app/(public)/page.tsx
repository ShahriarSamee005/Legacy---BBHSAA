// Placeholder home page (step 1.1). The real dashboard arrives in step 3.6.
export default function Home() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-[1120px] flex-col justify-center gap-4 px-4 sm:px-6 lg:px-8">
      <h1 className="font-display text-[40px] leading-[44px] font-bold tracking-[0.04em] uppercase">
        BBHSAAFT
      </h1>
      <p className="text-text-muted">Your alumni football ID. Coming soon.</p>
      <div className="flex gap-3">
        <span className="rounded-md bg-primary px-4 py-2 text-[15px] font-semibold text-primary-foreground">
          Primary
        </span>
        <span className="rounded-md border border-border bg-surface px-4 py-2 text-[15px]">
          Surface
        </span>
      </div>
    </main>
  );
}
