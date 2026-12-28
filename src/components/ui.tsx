import { cx } from "@/lib/format";

export function Button({
  variant = "primary",
  className,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "line" | "ghost" | "danger" }) {
  return (
    <button
      className={cx(
        "inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-md px-3.5 text-sm transition disabled:cursor-not-allowed disabled:opacity-50",
        variant === "primary" && "bg-ink text-paper hover:bg-accent",
        variant === "line" && "border border-line-strong bg-raised text-ink hover:border-ink",
        variant === "ghost" && "text-ink hover:bg-paper-2",
        variant === "danger" && "border border-danger/30 bg-danger-soft text-danger hover:border-danger",
        className,
      )}
      {...props}
    />
  );
}

export function TextInput(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={cx(
        "h-10 w-full rounded-md border border-line bg-raised px-3 text-sm text-ink outline-none placeholder:text-faint focus:border-ink",
        props.className,
      )}
    />
  );
}

export function SelectInput(props: React.SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select
      {...props}
      className={cx(
        "h-10 w-full rounded-md border border-line bg-raised px-3 text-sm text-ink outline-none focus:border-ink",
        props.className,
      )}
    />
  );
}

export function Field({ label, children, hint }: { label: string; children: React.ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm text-ink">{label}</span>
      {children}
      {hint ? <span className="mt-1.5 block text-xs leading-5 text-muted">{hint}</span> : null}
    </label>
  );
}

export function Panel({ children, className }: { children: React.ReactNode; className?: string }) {
  return <div className={cx("border border-line bg-raised", className)}>{children}</div>;
}
