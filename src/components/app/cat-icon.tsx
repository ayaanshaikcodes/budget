import {
  Utensils, TrainFront, ShoppingBag, ShoppingBasket, Clapperboard, Repeat, GraduationCap, Plane, HeartPulse, Receipt,
  Sparkles, CircleDashed, HandCoins, Briefcase, Building2, Laptop, Gift, Circle, CircleHelp, Coffee, Home, Car, PawPrint, Gamepad2, Shirt, Smartphone, ArrowLeftRight,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

export const ICONS: Record<string, LucideIcon> = {
  utensils: Utensils, "train-front": TrainFront, "shopping-bag": ShoppingBag, "shopping-basket": ShoppingBasket, clapperboard: Clapperboard,
  repeat: Repeat, "graduation-cap": GraduationCap, plane: Plane, "heart-pulse": HeartPulse, receipt: Receipt, sparkles: Sparkles,
  "circle-dashed": CircleDashed, "hand-coins": HandCoins, briefcase: Briefcase, "building-2": Building2, laptop: Laptop, gift: Gift,
  circle: Circle, "circle-help": CircleHelp, coffee: Coffee, home: Home, car: Car, "paw-print": PawPrint, gamepad: Gamepad2, shirt: Shirt, smartphone: Smartphone,
  transfer: ArrowLeftRight,
};

export function CatIcon({ icon, color, className, size = "md" }: { icon: string; color: string; className?: string; size?: "sm" | "md" | "lg" }) {
  const I = ICONS[icon] ?? Circle;
  return (
    <span
      className={cn("grid shrink-0 place-items-center rounded-xl", size === "sm" ? "size-7" : size === "lg" ? "size-11" : "size-9", className)}
      style={{ background: `color-mix(in oklab, ${color} 16%, transparent)`, color }}
    >
      <I className={size === "sm" ? "size-3.5" : "size-[18px]"} />
    </span>
  );
}
