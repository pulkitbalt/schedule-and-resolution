import { useMutation } from "@tanstack/react-query";
import { useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { createTicket } from "../api/queries";
import { Alert } from "../components/ui/Alert";
import { Button } from "../components/ui/Button";
import { reportsCopy, validationCopy } from "../constants/copy";
import { friendlyApiError } from "../utils/errors";
import { getUserTimeZone, parseDateTimeInput } from "../utils/time";

type FieldErrors = Partial<Record<"start" | "end", string>>;

export function ReportsPage() {
  const navigate = useNavigate();
  const timeZone = getUserTimeZone();
  const startRef = useRef<HTMLInputElement>(null);
  const endRef = useRef<HTMLInputElement>(null);
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [errors, setErrors] = useState<FieldErrors>({});
  const mutation = useMutation({
    mutationFn: createTicket,
    onSuccess: (ticket) => navigate(`/reports/${ticket.id}`),
  });

  function submit(event: FormEvent) {
    event.preventDefault();
    const startMs = parseDateTimeInput(start);
    const endMs = parseDateTimeInput(end);
    const nextErrors: FieldErrors = {};
    if (!Number.isFinite(startMs)) nextErrors.start = validationCopy.startInvalid;
    if (!Number.isFinite(endMs)) nextErrors.end = validationCopy.endInvalid;
    if (Number.isFinite(startMs) && startMs > Date.now()) nextErrors.start = validationCopy.ticketInFuture;
    if (Number.isFinite(endMs) && endMs > Date.now()) nextErrors.end = validationCopy.ticketInFuture;
    if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs <= startMs) nextErrors.end = validationCopy.endBeforeStart;
    setErrors(nextErrors);
    if (nextErrors.start) {
      startRef.current?.focus();
      return;
    }
    if (nextErrors.end) {
      endRef.current?.focus();
      return;
    }
    mutation.mutate({ start_at: startMs, end_at: endMs });
  }

  return (
    <section className="mx-auto max-w-5xl">
      <div className="grid gap-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center">
        <div>
          <p className="eyebrow">{reportsCopy.eyebrow}</p>
          <h1 className="page-title">{reportsCopy.title}</h1>
          <p className="mt-4 max-w-lg text-base leading-7 text-ink/65">{reportsCopy.introduction}</p>
          <div className="mt-8 hidden border-l-2 border-lime pl-5 lg:block">
            <p className="font-serif text-lg font-bold">{reportsCopy.explainerTitle}</p>
            <p className="mt-1 text-sm leading-6 text-ink/60">{reportsCopy.explainer}</p>
          </div>
        </div>

        <form onSubmit={submit} className="rounded-3xl bg-ink p-5 text-white shadow-panel sm:p-8" noValidate>
          <div className="mb-7 flex items-center justify-between border-b border-white/15 pb-5">
            <h2 className="font-serif text-2xl font-bold">{reportsCopy.windowTitle}</h2>
            <span className="rounded-full bg-lime px-3 py-1 text-xs font-bold text-ink">{reportsCopy.timeZone(timeZone)}</span>
          </div>
          <div className="space-y-5">
            <div>
              <label className="block text-sm font-bold" htmlFor="ticket-start">{reportsCopy.started(timeZone)}</label>
              <input ref={startRef} id="ticket-start" className="field mt-2 border-white/20 bg-white text-ink" type="datetime-local" value={start} onChange={(event) => setStart(event.target.value)} required aria-invalid={Boolean(errors.start)} aria-describedby={errors.start ? "ticket-start-error" : undefined} />
              {errors.start && <p id="ticket-start-error" className="mt-2 text-sm text-red-200">{errors.start}</p>}
            </div>
            <div>
              <label className="block text-sm font-bold" htmlFor="ticket-end">{reportsCopy.resolved(timeZone)}</label>
              <input ref={endRef} id="ticket-end" className="field mt-2 border-white/20 bg-white text-ink" type="datetime-local" value={end} onChange={(event) => setEnd(event.target.value)} required aria-invalid={Boolean(errors.end)} aria-describedby={errors.end ? "ticket-end-error" : undefined} />
              {errors.end && <p id="ticket-end-error" className="mt-2 text-sm text-red-200">{errors.end}</p>}
            </div>
            {mutation.isError && <Alert tone="errorHighContrast">{friendlyApiError(mutation.error, reportsCopy.createError)}</Alert>}
            <Button type="submit" className="w-full bg-lime text-ink hover:bg-white" disabled={mutation.isPending}>
              {mutation.isPending ? reportsCopy.creating : reportsCopy.calculate}
            </Button>
          </div>
        </form>
      </div>
    </section>
  );
}
