export function supportsDeveloperControls(path: string) {
  return ["/", "/adventure", "/programs", "/journal", "/settings", "/playground"].includes(path)
    || /^\/playground\/[1-4](?:\.\d+)?$/.test(path);
}
