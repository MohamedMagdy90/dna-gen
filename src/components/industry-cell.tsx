import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from '@/components/ui/tooltip';

interface IndustryCellProps {
  industry?: string;
  maxVisible?: number;
}

export function IndustryCell({ industry, maxVisible = 1 }: IndustryCellProps) {
  if (!industry) {
    return <span className="text-sm text-muted-foreground">-</span>;
  }

  // Split industries by comma and trim whitespace
  const industries = industry.split(',').map(i => i.trim()).filter(Boolean);

  if (industries.length === 0) {
    return <span className="text-sm text-muted-foreground">-</span>;
  }

  if (industries.length === 1) {
    return <span className="text-sm text-muted-foreground">{industries[0]}</span>;
  }

  // Show first industry + count
  const firstIndustry = industries[0];
  const remainingCount = industries.length - 1;

  return (
    <TooltipProvider>
      <Tooltip>
        <TooltipTrigger asChild>
          <div className="flex items-center gap-1 cursor-help">
            <span className="text-sm text-muted-foreground truncate max-w-[120px]">
              {firstIndustry}
            </span>
            <span className="text-xs text-muted-foreground/70 font-medium whitespace-nowrap">
              +{remainingCount}
            </span>
          </div>
        </TooltipTrigger>
        <TooltipContent side="top" className="max-w-[300px]">
          <div className="space-y-1">
            <p className="font-semibold text-xs mb-2">All Industries ({industries.length})</p>
            {industries.map((ind, idx) => (
              <p key={idx} className="text-xs">• {ind}</p>
            ))}
          </div>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
}
