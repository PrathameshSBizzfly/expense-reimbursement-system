import { BedDouble, Car, GraduationCap, Laptop, Package, Plane, Tag, UtensilsCrossed } from 'lucide-react';

/** Icon + soft tint per expense category (decorative; the category name is always shown too). */
const CATEGORY_ICONS = {
  TRAVEL: { icon: Plane, tint: 'bg-sky-50 text-sky-600' },
  MEALS: { icon: UtensilsCrossed, tint: 'bg-orange-50 text-orange-600' },
  ACCOMMODATION: { icon: BedDouble, tint: 'bg-violet-50 text-violet-600' },
  TRANSPORT: { icon: Car, tint: 'bg-teal-50 text-teal-600' },
  OFFICE_SUPPLIES: { icon: Package, tint: 'bg-amber-50 text-amber-600' },
  SOFTWARE: { icon: Laptop, tint: 'bg-indigo-50 text-indigo-600' },
  TRAINING: { icon: GraduationCap, tint: 'bg-pink-50 text-pink-600' },
  OTHER: { icon: Tag, tint: 'bg-slate-100 text-slate-600' },
};

export const categoryIcon = (category) => CATEGORY_ICONS[category] ?? CATEGORY_ICONS.OTHER;
