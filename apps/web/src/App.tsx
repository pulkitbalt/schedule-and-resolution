import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./components/AppShell";
import { ReportDetailPage } from "./pages/ReportDetailPage";
import { ReportsPage } from "./pages/ReportsPage";
import { SchedulesPage } from "./pages/SchedulesPage";

export function App() {
  return (
    <Routes>
      <Route element={<AppShell />}>
        <Route index element={<Navigate to="/schedules" replace />} />
        <Route path="schedules" element={<SchedulesPage />} />
        <Route path="reports" element={<ReportsPage />} />
        <Route path="reports/:ticket_id" element={<ReportDetailPage />} />
        <Route path="*" element={<Navigate to="/schedules" replace />} />
      </Route>
    </Routes>
  );
}
