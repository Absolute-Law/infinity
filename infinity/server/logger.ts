type LogLevel = "info" | "warn" | "error" | "debug";

export function slog(msg: string, module: string, level: LogLevel = "info", extra?: Record<string, unknown>) {
  const entry: Record<string, unknown> = {
    ts: new Date().toISOString(),
    level,
    module,
    msg,
    ...extra,
  };
  const json = JSON.stringify(entry);
  if (level === "error") {
    console.error(json);
  } else if (level === "warn") {
    console.warn(json);
  } else {
    console.log(json);
  }
}
