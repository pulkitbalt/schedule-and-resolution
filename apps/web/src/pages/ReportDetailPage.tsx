import { useQuery } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import { getResolutionReport, queryKeys } from "../api/queries";
import { ErrorState, LoadingState } from "../components/PageState";
import { reportsCopy } from "../constants/copy";
import { ReportResults } from "../features/reports/components/ReportResults";
import { friendlyApiError } from "../utils/errors";
import { formatDateTime, getUserTimeZone } from "../utils/time";

export function ReportDetailPage() {
  const { ticket_id: ticketId = "" } = useParams();
  const timeZone = getUserTimeZone();
  const reportQuery = useQuery({
    queryKey: queryKeys.report(ticketId),
    queryFn: () => getResolutionReport(ticketId),
    enabled: Boolean(ticketId),
  });

  if (reportQuery.isPending) return <LoadingState label={reportsCopy.loading} />;
  if (reportQuery.isError) return (
    <div className="mx-auto max-w-3xl">
      <ErrorState message={friendlyApiError(reportQuery.error, reportsCopy.loadError)} retry={() => reportQuery.refetch()} />
      <Link className="mt-5 inline-block text-sm font-bold text-moss underline underline-offset-4" to="/reports">{reportsCopy.anotherReport}</Link>
    </div>
  );

  const report = reportQuery.data;
  return (
    <section>
      <div className="mb-8 flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">{reportsCopy.savedEyebrow}</p>
          <h1 className="page-title">{reportsCopy.detailTitle}</h1>
          <p className="mt-3 text-sm text-ink/60">{reportsCopy.ticketWindow(formatDateTime(report.ticket.start_at), formatDateTime(report.ticket.end_at))}</p>
          <p className="mt-1 text-xs text-ink/50">{reportsCopy.displayedTimeZone(timeZone)}</p>
        </div>
        <Link className="inline-flex min-h-10 items-center justify-center rounded-lg border border-ink/20 bg-white px-4 py-2 text-sm font-semibold transition hover:border-ink/50" to="/reports">{reportsCopy.newReport}</Link>
      </div>

      <ReportResults agents={report.agents} />
    </section>
  );
}
