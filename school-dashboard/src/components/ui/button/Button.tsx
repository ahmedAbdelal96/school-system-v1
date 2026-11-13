import React, { type ButtonHTMLAttributes, type ReactNode } from "react";
import { Loader2 } from "lucide-react";

interface ButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> {
  children: ReactNode; // Button text or content
  size?: "sm" | "md" | "lg" | "icon"; // Button size
  variant?: "primary" | "outline" | "destructive" | "ghost" | "secondary" | "default"; // Button variant
  startIcon?: ReactNode; // Icon before the text
  endIcon?: ReactNode; // Icon after the text
  onClick?: React.MouseEventHandler<HTMLButtonElement>; // Click handler
  disabled?: boolean; // Disabled state
  isLoading?: boolean; // Loading state
  className?: string; // Additional classes
}

const Button: React.FC<ButtonProps> = ({
  children,
  size = "md",
  variant = "primary",
  startIcon,
  endIcon,
  onClick,
  className = "",
  disabled = false,
  isLoading = false,
  type = "button",
  ...rest
}) => {
  // Size Classes
  const sizeClasses = {
    sm: "h-9 px-3 text-sm",
    md: "h-11 px-4 text-sm",
    lg: "h-12 px-6 text-base",
    icon: "h-10 w-10 p-0",
  };

  // Variant Classes - Using semantic theme classes
  const variantClasses = {
    primary:
      "bg-primary text-white shadow-theme-sm hover:bg-primary-hover active:bg-primary-active focus-visible:ring-2 focus-visible:ring-primary/25",
    default:
      "bg-primary text-white shadow-theme-sm hover:bg-primary-hover active:bg-primary-active focus-visible:ring-2 focus-visible:ring-primary/25",
    secondary:
      "bg-surface-tertiary text-text-primary border border-border-light hover:bg-surface-primary hover:border-border-strong focus-visible:ring-2 focus-visible:ring-primary/20",
    outline:
      "bg-surface-primary text-text-primary border border-border-light hover:bg-surface-tertiary hover:border-border-strong focus-visible:ring-2 focus-visible:ring-primary/20",
    destructive:
      "bg-error-600 text-white shadow-theme-sm hover:bg-error-700 focus-visible:ring-2 focus-visible:ring-error-500/25",
    ghost:
      "bg-transparent text-text-primary hover:bg-surface-tertiary focus-visible:ring-2 focus-visible:ring-primary/20",
  };

  return (
    <button
      className={`inline-flex items-center justify-center rounded-xl font-medium gap-2 transition-colors duration-150 focus-visible:outline-none disabled:pointer-events-none ${className} ${
        sizeClasses[size]
      } ${variantClasses[variant]} ${
        disabled || isLoading ? "cursor-not-allowed opacity-50" : ""
      }`}
      onClick={onClick}
      disabled={disabled || isLoading}
      type={type}
      {...rest}
    >
      {isLoading && <Loader2 className="h-4 w-4 animate-spin" />}
      {!isLoading && startIcon && <span className="flex items-center">{startIcon}</span>}
      {children}
      {!isLoading && endIcon && <span className="flex items-center">{endIcon}</span>}
    </button>
  );
};

export { Button };
export default Button;
