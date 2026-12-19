export type JoystickDirection = { dx: number; dy: number };
export const MAX_TRAVEL_RATIO = 0.55;
type Bounds = { left: number; top: number; width: number; height: number };

export function joystickSample(bounds: Bounds, clientX: number, clientY: number) {
  const maxTravel = Math.min(bounds.width, bounds.height) / 2 * MAX_TRAVEL_RATIO;
  if (!Number.isFinite(maxTravel) || maxTravel <= 0 || !Number.isFinite(clientX) || !Number.isFinite(clientY)) return null;
  const rawX = clientX - bounds.left - bounds.width / 2;
  const rawY = clientY - bounds.top - bounds.height / 2;
  if (!Number.isFinite(rawX) || !Number.isFinite(rawY)) return null;
  const distance = Math.hypot(rawX, rawY);
  const scale = distance > maxTravel && distance > 0 ? maxTravel / distance : 1;
  return {
    direction: { dx: rawX * scale / maxTravel, dy: -rawY * scale / maxTravel },
    offsetX: rawX * scale,
    offsetY: rawY * scale,
  };
}
