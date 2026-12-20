import {
  Briefcase, Camera, Car, Compass, Gem, Gift, Globe, Handshake, Heart, Landmark, MapPinned,
  MessageSquareQuote, Mountain, Palmtree, Phone, Plane, Presentation, Ship, Sparkles, Star, Tent,
  UserPlus, UsersRound, UtensilsCrossed, type LucideIcon,
} from "lucide-react";
import type { NavIcon } from "@/lib/nav-menu";

const icons: Record<NavIcon, LucideIcon> = {
  mapPinned: MapPinned, globe: Globe, sparkles: Sparkles, heart: Heart, landmark: Landmark,
  usersRound: UsersRound, mountain: Mountain, gem: Gem, car: Car, plane: Plane, briefcase: Briefcase,
  presentation: Presentation, handshake: Handshake, userPlus: UserPlus, camera: Camera, compass: Compass,
  quote: MessageSquareQuote, phone: Phone, ship: Ship, palmtree: Palmtree, tent: Tent,
  utensils: UtensilsCrossed, gift: Gift, star: Star,
};

export function NavIconView({ icon, className }: { icon: NavIcon; className?: string }) {
  const Icon = icons[icon] ?? MapPinned;
  return <Icon className={className} aria-hidden />;
}
