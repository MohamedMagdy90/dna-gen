import { Badge } from '@/components/ui/badge';
import { LeadStatus } from '@/types';
import { CheckCircle2, Phone, Target, Trophy, XCircle, FileText } from 'lucide-react';

interface StatusBadgeProps {
  status: LeadStatus | undefined;
  className?: string;
}

const statusConfig = {
  new: {
    label: 'New',
    color: 'bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-300 border-blue-200 dark:border-blue-800',
    icon: Target,
  },
  contacted: {
    label: 'Contacted',
    color: 'bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-300 border-purple-200 dark:border-purple-800',
    icon: Phone,
  },
  qualified: {
    label: 'Qualified',
    color: 'bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-300 border-orange-200 dark:border-orange-800',
    icon: CheckCircle2,
  },
  proposal: {
    label: 'Proposal',
    color: 'bg-amber-100 text-amber-800 dark:bg-amber-900 dark:text-amber-300 border-amber-200 dark:border-amber-800',
    icon: FileText,
  },
  won: {
    label: 'Won',
    color: 'bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-300 border-green-200 dark:border-green-800',
    icon: Trophy,
  },
  lost: {
    label: 'Lost',
    color: 'bg-gray-100 text-gray-800 dark:bg-gray-900 dark:text-gray-300 border-gray-200 dark:border-gray-800',
    icon: XCircle,
  },
};

export function StatusBadge({ status, className = '' }: StatusBadgeProps) {
  const config = status ? statusConfig[status] : statusConfig.new;
  const Icon = config.icon;

  return (
    <Badge
      variant="outline"
      className={`${config.color} ${className} flex items-center gap-1 px-2 py-1`}
    >
      <Icon className="h-3 w-3" />
      {config.label}
    </Badge>
  );
}
