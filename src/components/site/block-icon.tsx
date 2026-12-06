import {
  BadgeCheck, Bed, Bus, CalendarRange, Camera, Check, Clock, Compass, ConciergeBell, Crown, Flower2, Gift, Globe,
  Headset, Heart, IndianRupee, Leaf, Map, Mountain, PhoneCall, Plane, ShieldCheck, Sparkles, Star, Sun, Users,
  UtensilsCrossed, Wallet, Briefcase, Building2, Handshake, Presentation, Trophy, Percent, Layers, Flag, Mail,
  MessageCircle, type LucideIcon,
} from "lucide-react";
import type { BlockIconName } from "@/lib/page-blocks";
import { cn } from "@/lib/utils";

export const blockIcons: Record<BlockIconName, LucideIcon> = {
  wallet: Wallet, badge: BadgeCheck, headset: Headset, shield: ShieldCheck, phone: PhoneCall, heart: Heart,
  rupee: IndianRupee, users: Users, mountain: Mountain, sparkles: Sparkles, crown: Crown, flower: Flower2,
  plane: Plane, map: Map, calendar: CalendarRange, concierge: ConciergeBell, check: Check, star: Star,
  camera: Camera, compass: Compass, globe: Globe, sun: Sun, leaf: Leaf, utensils: UtensilsCrossed, bed: Bed,
  bus: Bus, gift: Gift, clock: Clock, briefcase: Briefcase, building: Building2, handshake: Handshake,
  presentation: Presentation, trophy: Trophy, percent: Percent, layers: Layers, flag: Flag, mail: Mail, message: MessageCircle,
};

export function BlockIcon({ name, className }: { name?: unknown; className?: string }) {
  const Icon = blockIcons[name as BlockIconName] ?? Sparkles;
  return <Icon className={cn("h-5 w-5", className)} aria-hidden="true" />;
}
