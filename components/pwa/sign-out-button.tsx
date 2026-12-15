"use client";

/**
 * Sign out, and drop this phone's saved copies of the driver pages (they show the signed-in
 * driver's truck and receipts). Unsent reports stay in the outbox and send at the driver's next sign-in.
 */
export function SignOutButton({ className }: { className?: string }) {
  return (
    <form
      action="/auth/signout"
      method="post"
      onSubmit={() => navigator.serviceWorker?.controller?.postMessage({ type: "clear-private" })}
    >
      <button className={className}>Sign out</button>
    </form>
  );
}
