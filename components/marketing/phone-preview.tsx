import { Camera, FileText, Gauge, Home, Truck, User, Wrench } from "lucide-react";

/** Static mock of the driver portal on a phone. Sample data. */
export function PhonePreview() {
  return (
    <div className="mx-auto w-[min(300px,100%)] rounded-[2.4rem] border-[10px] border-navy-900 bg-navy-900 shadow-2xl shadow-black/30" aria-label="Driver app preview with sample data" role="img">
      <div className="overflow-hidden rounded-[1.8rem] bg-background text-foreground">
        <div className="bg-navy-950 px-5 pt-6 pb-5 text-white">
          <p className="text-xs text-white/70">Your truck</p>
          <p className="font-heading text-2xl font-extrabold [font-stretch:112%]">TRK-118</p>
          <p className="text-sm text-white/75">2021 Kenworth T680 · 318,402 mi</p>
        </div>
        <div className="grid grid-cols-2 gap-3 p-4">
          {[
            [Wrench, "Report issue"],
            [Gauge, "Update mileage"],
            [Camera, "Upload receipt"],
            [FileText, "Documents"],
          ].map(([Icon, label]) => {
            const I = Icon as typeof Wrench;
            return (
              <div key={label as string} className="grid min-h-20 place-items-center gap-1 rounded-xl border bg-card p-3 text-center text-sm font-semibold">
                <I className="size-6 text-primary" aria-hidden />
                {label as string}
              </div>
            );
          })}
        </div>
        <div className="mx-4 mb-4 rounded-xl bg-muted p-3 text-sm">
          <p className="font-semibold">Air dryer leak</p>
          <p className="text-muted-foreground">Approved · at Midstate Truck Repair</p>
        </div>
        <nav className="grid grid-cols-5 border-t py-2 text-[11px] text-muted-foreground" aria-hidden>
          {[
            [Home, "Home"],
            [Truck, "Vehicles"],
            [Wrench, "Report"],
            [FileText, "Docs"],
            [User, "Profile"],
          ].map(([Icon, l], i) => {
            const I = Icon as typeof Home;
            return (
              <span key={l as string} className={`grid place-items-center gap-0.5 ${i === 0 ? "text-primary" : ""}`}>
                <I className="size-5" />
                {l as string}
              </span>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
