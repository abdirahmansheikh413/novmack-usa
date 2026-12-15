/**
 * SHA-256 of a file, computed in the browser before uploading. Lets the server say "this file is
 * already filed" before anything is sent. The server recomputes the hash after upload and trusts
 * only its own result.
 */
export async function sha256Hex(file: Blob): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}
