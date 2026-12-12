import { forwardRef, useState, type InputHTMLAttributes, type ReactNode, type TextareaHTMLAttributes, type SelectHTMLAttributes } from "react";
import { Eye, EyeOff } from "lucide-react";
import { cn } from "@/utils/cn";

const controlBase =
  "w-full rounded-xl border bg-lavender-50 px-3.5 text-sm text-navy-900 placeholder:text-slate-400 transition " +
  "focus:border-brand-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-brand-500/30 disabled:cursor-not-allowed disabled:bg-slate-100";

function FieldShell({
  label,
  hint,
  error,
  htmlFor,
  children,
}: {
  label?: string;
  hint?: string;
  error?: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      {label && (
        <label htmlFor={htmlFor} className="block text-sm font-medium text-navy-800">
          {label}
        </label>
      )}
      {children}
      {error ? (
        <p className="text-xs text-rose-600" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="text-xs text-slate-500">{hint}</p>
      ) : null}
    </div>
  );
}

interface BaseProps {
  label?: string;
  hint?: string;
  error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement> & BaseProps & { leading?: ReactNode }>(
  function Input({ label, hint, error, leading, className, id, ...rest }, ref) {
    return (
      <FieldShell label={label} hint={hint} error={error} htmlFor={id}>
        <div className="relative">
          {leading && (
            <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400">{leading}</span>
          )}
          <input
            ref={ref}
            id={id}
            className={cn(controlBase, "h-11", leading && "pl-10", error ? "border-rose-400" : "border-brand-200", className)}
            {...rest}
          />
        </div>
      </FieldShell>
    );
  },
);

export const PasswordInput = forwardRef<HTMLInputElement, Omit<InputHTMLAttributes<HTMLInputElement>, "type"> & BaseProps>(
  function PasswordInput({ label, hint, error, className, id, ...rest }, ref) {
    const [visible, setVisible] = useState(false);
    return (
      <FieldShell label={label} hint={hint} error={error} htmlFor={id}>
        <div className="relative">
          <input
            ref={ref}
            id={id}
            type={visible ? "text" : "password"}
            className={cn(controlBase, "h-11 pr-11", error ? "border-rose-400" : "border-brand-200", className)}
            {...rest}
          />
          <button
            type="button"
            onClick={() => setVisible((v) => !v)}
            aria-label={visible ? "Hide password" : "Show password"}
            className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-1.5 text-slate-500 hover:bg-brand-50 hover:text-brand-700"
          >
            {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
          </button>
        </div>
      </FieldShell>
    );
  },
);

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement> & BaseProps & { mono?: boolean }>(
  function Textarea({ label, hint, error, className, id, mono, ...rest }, ref) {
    return (
      <FieldShell label={label} hint={hint} error={error} htmlFor={id}>
        <textarea
          ref={ref}
          id={id}
          className={cn(
            controlBase,
            "min-h-[140px] resize-y py-3",
            mono && "font-mono text-xs leading-relaxed",
            error ? "border-rose-400" : "border-brand-200",
            className,
          )}
          {...rest}
        />
      </FieldShell>
    );
  },
);

export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement> & BaseProps>(function Select(
  { label, hint, error, className, id, children, ...rest },
  ref,
) {
  return (
    <FieldShell label={label} hint={hint} error={error} htmlFor={id}>
      <select
        ref={ref}
        id={id}
        className={cn(controlBase, "h-11", error ? "border-rose-400" : "border-brand-200", className)}
        {...rest}
      >
        {children}
      </select>
    </FieldShell>
  );
});
