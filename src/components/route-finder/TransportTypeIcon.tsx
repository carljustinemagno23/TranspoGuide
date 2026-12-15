import {
  Bike,
  Bus,
  BusFront,
  Car,
  CarTaxiFront,
  Ship,
  type LucideIcon,
} from 'lucide-react';
import type { TransportationType } from '../../types/database';

const ICONS: Record<TransportationType['icon_key'], LucideIcon> = {
  jeepney: Bus,
  bus: BusFront,
  tricycle: Bike,
  van: Car,
  taxi: CarTaxiFront,
  ferry: Ship,
};

interface TransportTypeIconProps {
  iconKey: TransportationType['icon_key'];
  className?: string;
}

export function TransportTypeIcon({
  iconKey,
  className = 'h-4 w-4',
}: TransportTypeIconProps) {
  const Icon = ICONS[iconKey] ?? Bus;
  return <Icon className={className} aria-hidden="true" />;
}
