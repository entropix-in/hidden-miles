import {
  BedDouble, Bike, Binoculars, Bus, Camera, Car, Coffee, Flame, Footprints, House, Landmark,
  Leaf, Mountain, Music, Plane, Sailboat, Ship, ShoppingBag, Snowflake, Sun, Tent, Ticket,
  TrainFront, TreePine, Utensils, Waves, Wine, type LucideIcon,
} from "lucide-react";
import type { ItineraryBadge, ItineraryBadgeKind } from "@/data/tours";

/** Icons an admin can pick for an itinerary badge. Keys are what gets stored. */
export const badgeIcons = {
  coffee: { icon: Coffee, label: "Breakfast" },
  utensils: { icon: Utensils, label: "Meal" },
  wine: { icon: Wine, label: "Drinks" },
  flame: { icon: Flame, label: "Campfire" },
  bed: { icon: BedDouble, label: "Hotel" },
  house: { icon: House, label: "Homestay" },
  tent: { icon: Tent, label: "Camp" },
  car: { icon: Car, label: "Car" },
  bus: { icon: Bus, label: "Coach" },
  plane: { icon: Plane, label: "Flight" },
  train: { icon: TrainFront, label: "Train" },
  ship: { icon: Ship, label: "Cruise" },
  sailboat: { icon: Sailboat, label: "Boat" },
  bike: { icon: Bike, label: "Cycling" },
  footprints: { icon: Footprints, label: "Walk" },
  mountain: { icon: Mountain, label: "Mountains" },
  snowflake: { icon: Snowflake, label: "Snow" },
  tree: { icon: TreePine, label: "Nature" },
  leaf: { icon: Leaf, label: "Garden" },
  waves: { icon: Waves, label: "Water" },
  sun: { icon: Sun, label: "Leisure" },
  binoculars: { icon: Binoculars, label: "Wildlife" },
  camera: { icon: Camera, label: "Sightseeing" },
  landmark: { icon: Landmark, label: "Heritage" },
  music: { icon: Music, label: "Performance" },
  ticket: { icon: Ticket, label: "Entry" },
  shopping: { icon: ShoppingBag, label: "Shopping" },
} satisfies Record<string, { icon: LucideIcon; label: string }>;

export type BadgeIconKey = keyof typeof badgeIcons;
/** Stored when the admin chose no icon on purpose. */
export const NO_BADGE_ICON = "none";

export function isBadgeIconKey(value: unknown): value is BadgeIconKey | typeof NO_BADGE_ICON {
  return typeof value === "string" && (value === NO_BADGE_ICON || value in badgeIcons);
}

const labelIcons: [RegExp, BadgeIconKey][] = [
  [/breakfast|tea|coffee/i, "coffee"],
  [/houseboat|boat|shikara|cruise/i, "sailboat"],
  [/camp/i, "tent"],
  [/homestay/i, "house"],
  [/flight|airport/i, "plane"],
  [/train/i, "train"],
  [/gondola|snow|ski/i, "snowflake"],
  [/safari|wildlife/i, "binoculars"],
  [/walk|trek|hike/i, "footprints"],
  [/culture|heritage|fort|palace|temple|museum/i, "landmark"],
  [/shopping|market/i, "shopping"],
];

const kindIcons: Record<ItineraryBadgeKind, BadgeIconKey> = {
  meal: "utensils", stay: "bed", travel: "car", experience: "camera", leisure: "sun",
};

/** The chosen icon, or a sensible default from the label and kind. Null when turned off. */
export function iconForBadge(badge: ItineraryBadge): LucideIcon | null {
  if (badge.icon === NO_BADGE_ICON) return null;
  if (badge.icon && badge.icon in badgeIcons) return badgeIcons[badge.icon as BadgeIconKey].icon;
  const match = labelIcons.find(([pattern]) => pattern.test(badge.label));
  return badgeIcons[match?.[1] ?? kindIcons[badge.kind]].icon;
}
