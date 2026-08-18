import type { ReactNode } from "react";

type AlertTone = "error" | "errorHighContrast" | "info";

const toneClasses: Record<AlertTone, string> = {
  error: "border-rust/30 bg-rust/10 text-red-950",
  errorHighContrast: "border-red-200 bg-red-50 text-red-950",
  info: "border-moss/20 bg-moss/5 text-moss",
};

export function Alert({ children, tone = "error" }: { children: ReactNode; tone?: AlertTone }) {
  return (
    <div
      role={tone === "info" ? "status" : "alert"}
      className={`rounded-lg border px-4 py-3 text-sm ${toneClasses[tone]}`}
    >
      {children}
    </div>
  );
}
