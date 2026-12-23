// Assemble complete UTF-8 lines even when a code point spans notifications.
export class LineReader {
  private readonly bytes: Uint8Array;
  private readonly decoder = new TextDecoder("utf-8", { fatal: true });
  private length = 0;

  constructor(maxFrameBytes: number) {
    this.bytes = new Uint8Array(maxFrameBytes);
  }

  reset() {
    this.length = 0;
  }

  push(chunk: DataView, emit: (line: string) => void, reject?: (code: "FRAME_TOO_LARGE" | "INVALID_UTF8") => void) {
    for (let index = 0; index < chunk.byteLength; index++) {
      const byte = chunk.getUint8(index);
      if (byte !== 10) {
        if (this.length < this.bytes.length) this.bytes[this.length++] = byte;
        continue;
      }

      const length = this.length;
      this.reset();
      // The limit includes the newline. Drop an oversized frame in full.
      if (length === 0) continue;
      if (length >= this.bytes.length) {
        reject?.("FRAME_TOO_LARGE");
        continue;
      }

      let line: string;
      try {
        line = this.decoder.decode(this.bytes.subarray(0, length));
      } catch {
        reject?.("INVALID_UTF8");
        continue;
      }
      emit(line);
    }
  }
}
