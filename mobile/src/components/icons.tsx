import type { ComponentProps } from "react";
import { Ionicons } from "@expo/vector-icons";
import type {
  ActivityCategory,
  ExpenseCategory,
} from "@/lib/types";

export type IconName = ComponentProps<typeof Ionicons>["name"];

export const activityIcons: Record<ActivityCategory, IconName> = {
  "Ward Activity": "business-outline",
  "Relief Society": "heart-outline",
  "Elders Quorum": "people-outline",
  "Young Women": "flower-outline",
  "Young Men": "compass-outline",
  Primary: "extension-puzzle-outline",
  "Sunday School": "book-outline",
  "Service Project": "hand-left-outline",
  Other: "shapes-outline",
};

export const expenseIcons: Record<ExpenseCategory, IconName> = {
  Refreshments: "cafe-outline",
  Supplies: "bag-handle-outline",
  Facility: "business-outline",
  Transportation: "car-outline",
  Program: "musical-notes-outline",
  Other: "ellipsis-horizontal-outline",
};

export function activityIcon(category: string): IconName {
  return activityIcons[category as ActivityCategory] ?? "shapes-outline";
}

export function expenseIcon(category: string): IconName {
  return expenseIcons[category as ExpenseCategory] ?? "ellipsis-horizontal-outline";
}
