import type QrScannerType from 'qr-scanner';

/** A running camera scanner. `stop()` also destroys it. */
export interface LiveScanner {
  start(): Promise<void>;
  stop(): void;
}

// PLAN §18: the only module that imports `qr-scanner`, so the library can be replaced locally.
// It loads on first use, so neither it nor its worker is in the entry chunk.
let libraryPromise: Promise<typeof QrScannerType> | null = null;

function loadLibrary(): Promise<typeof QrScannerType> {
  libraryPromise ??= import('qr-scanner').then((module) => module.default);
  return libraryPromise;
}

/** Whether the device has a camera; false when the check itself fails. */
export async function hasCamera(): Promise<boolean> {
  try {
    const QrScanner = await loadLibrary();
    return await QrScanner.hasCamera();
  } catch {
    return false;
  }
}

/** Decodes the QR code in a picture. Rejects when there is none or the picture can't be read. */
export async function scanImage(file: File): Promise<string> {
  const QrScanner = await loadLibrary();
  const result = await QrScanner.scanImage(file, { returnDetailedScanResult: true });
  return result.data;
}

/** Prepares a rear-camera scanner on `video`; `onDecode` receives each decoded text. */
export async function createScanner(
  video: HTMLVideoElement,
  onDecode: (text: string) => void,
): Promise<LiveScanner> {
  const QrScanner = await loadLibrary();
  const scanner = new QrScanner(video, (result) => onDecode(result.data), {
    preferredCamera: 'environment',
    returnDetailedScanResult: true,
  });
  return {
    start: () => scanner.start(),
    stop: () => {
      scanner.stop();
      scanner.destroy();
    },
  };
}
