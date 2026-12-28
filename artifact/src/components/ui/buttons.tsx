import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  children: ReactNode;
  isLoading?: boolean;
}

/**
 * Primary Button - Main action button
 * Blue background with glow effect
 * Use for: Accept Quest, Save, Submit, Confirm
 */
export const PrimaryButton = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ children, isLoading, disabled, className = "", ...props }, ref) => {
    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={`
          px-4 py-2.5 cut
          bg-sl-blue text-[#04080f]
          font-bold text-base
          border border-transparent
          transition-all duration-200
          cursor-pointer
          hover:bg-white
          shadow-[0_0_15px_rgba(0,163,255,0.4)]
          hover:shadow-[0_0_20px_rgba(0,163,255,0.6)]
          disabled:opacity-50 disabled:cursor-not-allowed disabled:shadow-none
          ${className}
        `}
        {...props}
      >
        {isLoading ? (
          <span className="flex items-center justify-center gap-2">
            <span className="w-4 h-4 border-2 border-sl-black border-t-transparent rounded-full animate-spin" />
            
          </span>
        ) : (
          children
        )}
      </button>
    );
  },
);
PrimaryButton.displayName = "PrimaryButton";

/**
 * Secondary Button - Secondary action button
 * Outline/ghost style
 * Use for: Cancel, Back, Close
 */
export const SecondaryButton = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ children, isLoading, disabled, className = "", ...props }, ref) => {
    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={`
          px-4 py-2.5 cut
          bg-transparent text-sl-silver-muted
          font-bold text-base
          border border-sl-gray-muted
          transition-all duration-200
          cursor-pointer
          hover:text-sl-silver hover:bg-sl-gray hover:border-sl-silver-muted
          disabled:opacity-50 disabled:cursor-not-allowed
          ${className}
        `}
        {...props}
      >
        {isLoading ? (
          <span className="flex items-center justify-center gap-2">
            <span className="w-4 h-4 border-2 border-sl-silver-muted border-t-transparent rounded-full animate-spin" />
            
          </span>
        ) : (
          children
        )}
      </button>
    );
  },
);
SecondaryButton.displayName = "SecondaryButton";

/**
 * Danger Button - Destructive action button
 * Red styling
 * Use for: Delete, Remove, Logout
 */
export const DangerButton = forwardRef<HTMLButtonElement, ButtonProps>(
  ({ children, isLoading, disabled, className = "", ...props }, ref) => {
    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={`
          px-4 py-2.5 cut
          bg-transparent text-sl-red
          font-bold text-base
          border border-sl-red/30
          transition-all duration-200
          cursor-pointer
          hover:bg-sl-red/10 hover:border-sl-red
          hover:shadow-[0_0_10px_rgba(230,57,70,0.3)]
          disabled:opacity-50 disabled:cursor-not-allowed
          ${className}
        `}
        {...props}
      >
        {isLoading ? (
          <span className="flex items-center justify-center gap-2">
            <span className="w-4 h-4 border-2 border-sl-red border-t-transparent rounded-full animate-spin" />
            
          </span>
        ) : (
          children
        )}
      </button>
    );
  },
);
DangerButton.displayName = "DangerButton";
