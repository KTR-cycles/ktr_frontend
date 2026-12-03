"use client";

interface LoadingSpinnerProps {
  fullscreen?: boolean;
  label?: string;
}

export default function LoadingSpinner({
  fullscreen = false,
  label = "Loading KTR Cycle World...",
}: LoadingSpinnerProps) {
  return (
    <div
      className={
        fullscreen
          ? "fixed inset-0 z-[9999] flex items-center justify-center bg-white/95 dark:bg-background/95 backdrop-blur-sm"
          : "min-h-[60vh] w-full flex items-center justify-center py-16 bg-background"
      }
      role="status"
      aria-live="polite"
    >
      <div className="flex flex-col items-center gap-6">
        <div className="relative w-40 h-20">
          {/* Back Wheel */}
          <div className="absolute left-0 top-4 w-16 h-16 rounded-full border-4 border-primary/20" />
          <div className="absolute left-0 top-4 w-16 h-16 rounded-full border-4 border-transparent border-t-primary animate-spin" />

          {/* Front Wheel */}
          <div className="absolute right-0 top-4 w-16 h-16 rounded-full border-4 border-primary/20" />
          <div className="absolute right-0 top-4 w-16 h-16 rounded-full border-4 border-transparent border-t-primary animate-spin" />

          {/* Cycle Frame */}
          <div className="absolute top-2 left-8 w-24 h-0.5 bg-primary" />
          <div
            className="absolute top-6 left-8 w-24 h-0.5 bg-primary origin-left"
            style={{ transform: "rotate(-15deg)" }}
          />
          <div className="absolute top-2 left-8 w-0.5 h-8 bg-primary" />
          <div className="absolute top-6 left-8 w-16 h-0.5 bg-primary" />
          <div className="absolute top-2 right-8 w-0.5 h-8 bg-primary" />
          <div
            className="absolute top-6 right-8 w-0.5 h-8 bg-primary origin-top"
            style={{ transform: "rotate(-10deg)" }}
          />
          <div className="absolute w-3 h-2 bg-primary rounded-sm" style={{ left: 6, top: 1 }} />
          <div className="absolute w-6 h-0.5 bg-primary rounded-full" style={{ right: 5, top: 1 }} />
        </div>

        <div className="flex flex-col items-center gap-2">
          <p className="text-base sm:text-lg font-semibold text-foreground animate-pulse">
            {label}
          </p>
        </div>
      </div>
    </div>
  );
}
