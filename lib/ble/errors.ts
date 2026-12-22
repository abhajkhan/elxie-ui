type BleErrorCode = "UNSUPPORTED" | "SERVICE_UNAVAILABLE" | "DISCONNECTED" | "HELLO_TIMEOUT" |
  "REQUEST_TIMEOUT" | "INVALID_RESPONSE" | "WRITE_FAILED" | "P3_AUTH_REQUIRED";

export class BleError extends Error {
  constructor(readonly code: BleErrorCode, message: string) { super(message); }
}

export class ProductResponseError extends Error {
  constructor(readonly code: string, readonly retryable: boolean) { super(code); }
}

export function bleErrorCode(error: unknown) {
  if (error instanceof BleError || error instanceof ProductResponseError) return error.code;
  if (error instanceof DOMException) {
    switch (error.name) {
      case "NotFoundError": return "NO_DEVICE_SELECTED";
      case "SecurityError":
      case "NotAllowedError": return "PERMISSION_DENIED";
      case "NetworkError": return "LINK_FAILED";
      case "NotSupportedError": return "UNSUPPORTED";
      case "AbortError": return "DISCONNECTED";
    }
  }
  return "UNEXPECTED";
}

export function bleErrorMessage(error: unknown, action: "connect" | "control" | "feedback" = "connect") {
  switch (bleErrorCode(error)) {
    case "NO_DEVICE_SELECTED": return "No robot selected. Choose your ELXIE in the Bluetooth window.";
    case "PERMISSION_DENIED": return "Bluetooth access was blocked. Check this site’s Bluetooth permissions.";
    case "UNSUPPORTED": return "Bluetooth needs a compatible browser over HTTPS. Try Chrome on Android or desktop.";
    case "SERVICE_UNAVAILABLE":
    case "VERSION_MISMATCH": return "This robot’s firmware is incompatible with this app. Update ELXIE’s firmware.";
    case "HELLO_TIMEOUT": return "ELXIE didn’t answer the product handshake. Check its firmware and try again.";
    case "P3_AUTH_REQUIRED":
    case "UNAUTHORIZED": return "This version of ELXIE requires device authorization, which is unavailable in this app.";
    case "DISCONNECTED":
    case "LINK_FAILED": return "The Bluetooth connection was lost or couldn’t be opened. Keep ELXIE nearby and reconnect.";
    case "REQUEST_TIMEOUT": return "ELXIE didn’t answer in time. Check the connection and try again.";
    case "WRITE_FAILED": return "Couldn’t send the command to ELXIE. Check the connection and try again.";
    case "INVALID_RESPONSE": return "ELXIE sent an unexpected reply. Reconnect and check its firmware if this continues.";
    case "CARD_NOT_PRESENT": return "No card was read. Put a player card (Owl or Turtle) fully into ELXIE’s card slot, then detect again.";
    case "CARD_CHANGED": return "The card was removed, changed or timed out. Start a new card detection.";
    case "CARD_IN_USE": return "That card is already linked to another child on ELXIE. Use a free card.";
    case "PROFILE_LIMIT": return "ELXIE already has two linked children. A third child can’t take a slot on this robot.";
    case "LINK_EXPIRED": return "The card link expired. Detect the card again to start a new link.";
    case "INVALID_PROFILE": return "ELXIE rejected this profile association. Keep the pending profile and check the existing robot link.";
    case "STORAGE_FAILURE": return "ELXIE couldn’t save the link. Keep the card inserted and retry; the profile stays pending until confirmed.";
    case "BUSY": return "ELXIE is busy. Finish the current activity and try again.";
    case "CONTROL_DENIED": return "ELXIE didn’t grant app control. Check the current controller and try again.";
    case "SESSION_EXPIRED": return "App control expired. Take control again before driving.";
    case "INVALID_STATE": return "ELXIE isn’t ready for that action. Check its current activity and try again.";
    case "SAFETY_RESTRICTED": return "ELXIE blocked movement for safety. Check the area around the robot.";
    default: return action === "feedback" ? "ELXIE couldn’t apply that feedback. Check app control and try again."
      : action === "control" ? "Couldn’t change ELXIE’s control. Check the connection and try again."
      : "Couldn’t connect. Check that ELXIE is on, nearby, and ready to connect.";
  }
}
