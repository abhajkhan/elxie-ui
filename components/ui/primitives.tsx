import Link from "next/link";
import type { ButtonHTMLAttributes, ComponentProps, HTMLAttributes, ReactNode } from "react";

export type ButtonVariant = "primary" | "secondary" | "outline" | "ghost" | "danger";
type ButtonVisual = { variant?: ButtonVariant; fullWidth?: boolean; icon?: ReactNode };
type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & ButtonVisual;
type ButtonLinkProps = ComponentProps<typeof Link> & ButtonVisual;

function classes(base: string, extra?: string) {
  return extra ? base + " " + extra : base;
}

function ButtonContent({ icon, children }: { icon?: ReactNode; children: ReactNode }) {
  return <>{icon != null && <span className="elxie-button-icon" aria-hidden="true">{icon}</span>}<span>{children}</span></>;
}

export function Button({ variant = "primary", fullWidth = false, icon, children, className, type = "button", ...props }: ButtonProps) {
  return <button {...props} type={type} className={classes("elxie-button", className)} data-variant={variant} data-full={fullWidth || undefined}><ButtonContent icon={icon}>{children}</ButtonContent></button>;
}

export function ButtonLink({ variant = "primary", fullWidth = false, icon, children, className, ...props }: ButtonLinkProps) {
  return <Link {...props} className={classes("elxie-button", className)} data-variant={variant} data-full={fullWidth || undefined}><ButtonContent icon={icon}>{children}</ButtonContent></Link>;
}

type IconButtonProps = Omit<ButtonProps, "children" | "icon" | "fullWidth" | "aria-label"> & { label: string; icon: ReactNode };
export function IconButton({ label, icon, variant = "outline", className, type = "button", ...props }: IconButtonProps) {
  return <button {...props} type={type} aria-label={label} className={classes("elxie-button", className)} data-variant={variant} data-icon-only><span className="elxie-button-icon" aria-hidden="true">{icon}</span></button>;
}

export type CardTone = "default" | "teal" | "blue" | "coral" | "amber";
export function Card({ tone = "default", className, children, ...props }: HTMLAttributes<HTMLDivElement> & { tone?: CardTone }) {
  return <div {...props} className={classes("elxie-card", className)} data-tone={tone}>{children}</div>;
}

export type StatusTone = "neutral" | "success" | "warning" | "danger" | "info";
export function StatusPill({ tone = "neutral", icon, children }: { tone?: StatusTone; icon?: ReactNode; children: ReactNode }) {
  return <span className="elxie-status" data-tone={tone}>{icon != null && <span className="elxie-button-icon" aria-hidden="true">{icon}</span>}{children}</span>;
}

export function SectionHeading({ title, description }: { title: string; description?: string }) {
  return <div><h2 className="elxie-section-title">{title}</h2>{description && <p className="elxie-caption">{description}</p>}</div>;
}

export function ProgressBar({ label, value }: { label: string; value: number }) {
  const percent = Number.isFinite(value) ? Math.round(Math.max(0, Math.min(100, value))) : 0;
  return <div className="elxie-progress">
    <div className="elxie-progress-label" aria-hidden="true"><span>{label}</span><span>{percent}%</span></div>
    <div className="elxie-progress-track" role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={percent}>
      <span className="elxie-progress-fill" style={{ width: percent + "%" }} />
    </div>
  </div>;
}
