import React from "react";

type BadgeVariant = "light" | "solid" | "default" | "secondary" | "outline" | "success" | "warning" | "destructive" | "error" | "info";
type BadgeSize = "sm" | "md";
type BadgeColor =
  | "primary"
  | "success"
  | "error"
  | "warning"
  | "info"
  | "light"
  | "dark";

interface BadgeProps {
  variant?: BadgeVariant; // Light or solid variant
  size?: BadgeSize; // Badge size
  color?: BadgeColor; // Badge color
  startIcon?: React.ReactNode; // Icon at the start
  endIcon?: React.ReactNode; // Icon at the end
  className?: string;
  children: React.ReactNode; // Badge content
}

const Badge: React.FC<BadgeProps> = ({
  variant = "light",
  color = "primary",
  size = "md",
  startIcon,
  endIcon,
  className = "",
  children,
}) => {
  const baseStyles =
    "inline-flex items-center px-2.5 py-1 justify-center gap-1 rounded-full font-semibold leading-none";

  // Define size styles
  const sizeStyles = {
    sm: "text-theme-xs", // Smaller padding and font size
    md: "text-sm", // Default padding and font size
  };

  // Define color styles for variants - Using semantic theme classes
  const variants = {
    light: {
      primary:
        "bg-primary-light text-text-brand",
      success:
        "bg-success-50 text-success-600 dark:bg-success-500/15 dark:text-success-500",
      error:
        "bg-error-50 text-error-600 dark:bg-error-500/15 dark:text-error-500",
      warning:
        "bg-warning-50 text-warning-600 dark:bg-warning-500/15 dark:text-orange-400",
      info: "bg-blue-light-50 text-blue-light-500 dark:bg-blue-light-500/15 dark:text-blue-light-500",
      light: "bg-surface-tertiary text-text-secondary",
      dark: "bg-gray-500 text-white dark:bg-border-strong dark:text-white",
    },
    solid: {
      primary: "bg-primary text-white",
      success: "bg-success-500 text-white dark:text-white",
      error: "bg-error-500 text-white dark:text-white",
      warning: "bg-warning-500 text-white dark:text-white",
      info: "bg-blue-light-500 text-white dark:text-white",
      light: "bg-gray-400 dark:bg-white/5 text-white dark:text-white/80",
      dark: "bg-gray-700 text-white dark:text-white",
    },
  };

  // Get styles based on size and color variant
  const sizeClass = sizeStyles[size];
  const normalizedVariant: "light" | "solid" =
    variant === "solid" ||
    variant === "default" ||
    variant === "success" ||
    variant === "warning" ||
    variant === "destructive" ||
    variant === "error" ||
    variant === "info"
      ? "solid"
      : "light";
  const normalizedColor: BadgeColor =
    variant === "secondary"
      ? "dark"
      : variant === "outline"
      ? "light"
      : variant === "success"
      ? "success"
      : variant === "warning"
      ? "warning"
      : variant === "destructive"
      ? "error"
      : variant === "error"
      ? "error"
      : variant === "info"
      ? "info"
      : color;
  const colorStyles = variants[normalizedVariant][normalizedColor];

  return (
    <span className={`${baseStyles} ${sizeClass} ${colorStyles} ${className}`}>
      {startIcon && <span className="mr-1">{startIcon}</span>}
      {children}
      {endIcon && <span className="ml-1">{endIcon}</span>}
    </span>
  );
};

export { Badge };
export default Badge;
