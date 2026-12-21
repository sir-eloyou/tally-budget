import {
  BookOpen,
  Building2,
  Car,
  Church,
  Compass,
  CupSoda,
  Ellipsis,
  Flower2,
  HandHeart,
  HeartHandshake,
  Music,
  Puzzle,
  Shapes,
  ShoppingBag,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { ActivityCategory, ExpenseCategory } from "@/lib/types";

const activityIcons: Record<ActivityCategory, LucideIcon> = {
  "Ward Activity": Church,
  "Relief Society": HeartHandshake,
  "Elders Quorum": Users,
  "Young Women": Flower2,
  "Young Men": Compass,
  Primary: Puzzle,
  "Sunday School": BookOpen,
  "Service Project": HandHeart,
  Other: Shapes,
};

const expenseIcons: Record<ExpenseCategory, LucideIcon> = {
  Refreshments: CupSoda,
  Supplies: ShoppingBag,
  Facility: Building2,
  Transportation: Car,
  Program: Music,
  Other: Ellipsis,
};

export function categorySlug(category: string): string {
  return category.toLowerCase().replace(/[^a-z0-9]+/g, "-");
}

export function ActivityCategoryIcon({
  category,
  size = 15,
}: {
  category: ActivityCategory;
  size?: number;
}) {
  const Icon = activityIcons[category] ?? Shapes;
  return <Icon size={size} strokeWidth={2.2} aria-hidden="true" />;
}

export function ExpenseCategoryIcon({
  category,
  size = 14,
}: {
  category: ExpenseCategory;
  size?: number;
}) {
  const Icon = expenseIcons[category] ?? Ellipsis;
  return <Icon size={size} strokeWidth={2.2} aria-hidden="true" />;
}
