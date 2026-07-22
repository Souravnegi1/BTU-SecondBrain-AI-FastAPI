import { AlertTriangle, RefreshCw, X } from "lucide-react";
import { Button } from "@/components/ui/button";

interface ErrorStateProps {
  title?: string;
  message: string;
  onRetry?: () => void;
  onDismiss?: () => void;
  variant?: "inline" | "card";
}

export function ErrorState({
  title = "Something went wrong",
  message,
  onRetry,
  onDismiss,
  variant = "card",
}: ErrorStateProps) {
  if (variant === "inline") {
    return (
      <div className="flex items-start gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs animate-fade-in">
        <AlertTriangle className="h-3.5 w-3.5 text-destructive mt-0.5 shrink-0" />
        <p className="text-destructive flex-1 min-w-0 break-words">{message}</p>
        {onDismiss && (
          <button
            onClick={onDismiss}
            className="text-destructive/70 hover:text-destructive shrink-0"
            aria-label="Dismiss"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-destructive/30 bg-gradient-card overflow-hidden animate-fade-in-up shadow-card">
      <div className="flex items-start gap-4 p-5">
        <div className="h-11 w-11 rounded-xl bg-destructive/15 border border-destructive/30 flex items-center justify-center shrink-0 pulse-ring">
          <AlertTriangle className="h-5 w-5 text-destructive" />
        </div>
        <div className="flex-1 min-w-0">
          <h4 className="font-display font-semibold text-foreground mb-1">{title}</h4>
          <p className="text-sm text-muted-foreground break-words">{message}</p>
          {onRetry && (
            <Button
              onClick={onRetry}
              variant="outline"
              size="sm"
              className="mt-3 gap-2 border-destructive/40 hover:border-destructive hover:bg-destructive/10 text-destructive"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Try Again
            </Button>
          )}
        </div>
        {onDismiss && (
          <button
            onClick={onDismiss}
            className="text-muted-foreground hover:text-foreground shrink-0"
            aria-label="Dismiss"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
