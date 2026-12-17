export type ShellMode = "standalone" | "root" | "nested";
export function getShellMode(pathname: string): ShellMode {
  const path = pathname.replace(/\/+$/, "") || "/";
  if (["/welcome", "/sign-in", "/sign-up", "/settings/firmware", "/playground/blocks", "/design-system"].some(prefix => path === prefix || path.startsWith(prefix + "/"))) return "standalone";
  if (path === "/rc-mode" || path.startsWith("/playground/")) return "nested";
  return "root";
}
