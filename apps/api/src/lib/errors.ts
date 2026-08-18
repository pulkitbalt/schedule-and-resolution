export class AppError extends Error {
  constructor(
    readonly statusCode: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = "AppError";
  }
}

export function notFound(resource: "agent" | "schedule" | "ticket"): AppError {
  return new AppError(404, `${resource}_not_found`, `${resource[0]?.toUpperCase()}${resource.slice(1)} not found`);
}
