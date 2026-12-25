import {
  ACTIVITY_STATUS_LABELS,
  EXPENSE_STATUS_LABELS,
  type ActivityCategory,
  type ActivityStatus,
  type ExpenseStatus,
} from "@/lib/types";
import { categoryColors, statusColors } from "@/theme";
import { Pill } from "@/components/ui";
import { activityIcon } from "@/components/icons";

export function ActivityCategoryPill({
  category,
}: {
  category: ActivityCategory;
}) {
  const palette = categoryColors[category] ?? categoryColors.Other;
  return (
    <Pill
      label={category}
      background={palette.background}
      color={palette.text}
      icon={activityIcon(category)}
    />
  );
}

export function ActivityStatusPill({ status }: { status: ActivityStatus }) {
  const palette = statusColors[status] ?? statusColors.planned;
  return (
    <Pill
      label={ACTIVITY_STATUS_LABELS[status] ?? status}
      background={palette.background}
      color={palette.text}
    />
  );
}

export function ExpenseStatusPill({ status }: { status: ExpenseStatus }) {
  const palette = statusColors[status] ?? statusColors.submitted;
  return (
    <Pill
      label={EXPENSE_STATUS_LABELS[status] ?? status}
      background={palette.background}
      color={palette.text}
    />
  );
}
