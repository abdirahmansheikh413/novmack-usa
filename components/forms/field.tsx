import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

type Common = { name: string; label: string; errors?: string[]; hint?: string; className?: string; /** Keeps ids unique when two forms share a page. */ idPrefix?: string };

/** Accessible label + control + error message, wired with aria-invalid / aria-describedby. */
export function Field({
  name,
  label,
  errors,
  hint,
  className,
  multiline,
  idPrefix = "",
  ...props
}: Common & { multiline?: boolean } & React.InputHTMLAttributes<HTMLInputElement> & React.TextareaHTMLAttributes<HTMLTextAreaElement>) {
  const id = `f-${idPrefix}${name}`;
  const describedBy = [errors?.length ? `${id}-err` : null, hint ? `${id}-hint` : null].filter(Boolean).join(" ") || undefined;
  const control = {
    id,
    name,
    "aria-invalid": errors?.length ? true : undefined,
    "aria-describedby": describedBy,
    className: "h-11 text-base md:text-base",
  };
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={id} className="text-sm font-medium">
        {label}
      </Label>
      {multiline ? (
        <Textarea {...control} {...props} className="min-h-28 text-base md:text-base" />
      ) : (
        <Input {...control} {...props} />
      )}
      {hint && !errors?.length ? (
        <p id={`${id}-hint`} className="text-sm text-muted-foreground">
          {hint}
        </p>
      ) : null}
      {errors?.length ? (
        <p id={`${id}-err`} className="text-sm font-medium text-destructive">
          {errors[0]}
        </p>
      ) : null}
    </div>
  );
}

/** Native select styled to match inputs (works well on phones and with plain FormData). */
export function SelectField({
  name,
  label,
  errors,
  options,
  className,
  idPrefix = "",
  ...props
}: Common & { options: readonly { value: string; label: string }[] } & React.SelectHTMLAttributes<HTMLSelectElement>) {
  const id = `f-${idPrefix}${name}`;
  return (
    <div className={cn("grid gap-1.5", className)}>
      <Label htmlFor={id} className="text-sm font-medium">
        {label}
      </Label>
      <select
        id={id}
        name={name}
        aria-invalid={errors?.length ? true : undefined}
        aria-describedby={errors?.length ? `${id}-err` : undefined}
        className="h-11 w-full rounded-lg border border-input bg-background px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 aria-invalid:border-destructive dark:bg-input/30"
        {...props}
      >
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {errors?.length ? (
        <p id={`${id}-err`} className="text-sm font-medium text-destructive">
          {errors[0]}
        </p>
      ) : null}
    </div>
  );
}

export function FormMessage({ state }: { state: { ok: boolean; message?: string } }) {
  if (!state.message) return null;
  return (
    <p
      role={state.ok ? "status" : "alert"}
      className={cn(
        "rounded-lg px-4 py-3 text-sm font-medium",
        state.ok ? "bg-success/12 text-[oklch(0.42_0.12_155)] dark:text-success" : "bg-destructive/10 text-destructive",
      )}
    >
      {state.message}
    </p>
  );
}

/** Hidden field bots fill in and people never see. */
export function Honeypot() {
  return (
    <div aria-hidden className="absolute -left-[9999px] size-px overflow-hidden">
      <label>
        Website
        <input type="text" name="website" tabIndex={-1} autoComplete="off" />
      </label>
    </div>
  );
}
