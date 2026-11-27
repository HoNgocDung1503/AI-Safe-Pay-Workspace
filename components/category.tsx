"use client";

import {
  Car,
  Gift,
  HeartPulse,
  Hotel,
  PiggyBank,
  Receipt,
  ShoppingBag,
  Ticket,
  Utensils,
  Zap,
} from "lucide-react";

/* ============================================================
   Resolves a stored icon key to a lucide icon component.
   Keys come from lib/types.ts CATEGORY_ICONS.
   ============================================================ */

const MAP = {
  utensils: Utensils,
  car: Car,
  hotel: Hotel,
  ticket: Ticket,
  "shopping-bag": ShoppingBag,
  receipt: Receipt,
  zap: Zap,
  "heart-pulse": HeartPulse,
  gift: Gift,
  "piggy-bank": PiggyBank,
} as const;

export function CategoryIcon({
  name,
  className,
}: {
  name: string;
  className?: string;
}) {
  const Icon = MAP[name as keyof typeof MAP] ?? Receipt;
  return <Icon className={className} />;
}
