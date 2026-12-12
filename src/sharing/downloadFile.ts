/** Gives the browser time to start the download before the object URL goes away. */
const REVOKE_DELAY_MS = 1000;

/** Saves a file through the browser's download UI, using an object URL that is revoked afterwards. */
export function downloadFile(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
}
