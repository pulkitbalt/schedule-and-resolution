import { Button } from "./ui/Button";

export function LoadingState({ label }: { label: string }) {
  return (
    <div role="status" className="grid min-h-48 place-items-center rounded-xl border border-ink/10 bg-white p-8 text-center">
      <div>
        <span className="mx-auto mb-3 block size-7 animate-spin rounded-full border-2 border-moss/20 border-t-moss" aria-hidden="true" />
        <p className="text-sm font-medium text-ink/65">{label}</p>
      </div>
    </div>
  );
}

export function ErrorState({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <div role="alert" className="rounded-xl border border-rust/30 bg-rust/10 p-6">
      <p className="font-bold">We couldn&apos;t load this data.</p>
      <p className="mt-1 text-sm text-ink/70">{message}</p>
      {retry && <Button className="mt-4" variant="secondary" onClick={retry}>Try again</Button>}
    </div>
  );
}
