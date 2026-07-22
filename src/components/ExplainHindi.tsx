import { Languages } from "lucide-react";
import { Button } from "@/components/ui/button";

interface Props {
  onClick: () => void;
  disabled?: boolean;
}

export function ExplainHindi({ onClick, disabled }: Props) {
  return (
    <Button
      onClick={onClick}
      disabled={disabled}
      variant="outline"
      size="sm"
      className="gap-2 border-accent/30 hover:border-accent hover:bg-accent/10 text-accent"
    >
      <Languages className="h-4 w-4" />
      <span className="hidden sm:inline">Explain in Hindi</span>
      <span className="sm:hidden">हिंदी</span>
    </Button>
  );
}
