// Иконки направлений для сцены частиц (отдельный модуль — чтобы в сборку попали только эти 7)
import { Baby, Brain, Ear, HeartPulse, ScanHeart, Stethoscope, Venus } from 'lucide';
import type { DirectionId } from '@/data/clinic';

export const directionIcons = {
  therapy: Stethoscope,
  pediatrics: Baby,
  cardiology: HeartPulse,
  neurology: Brain,
  gynecology: Venus,
  ent: Ear,
  ultrasound: ScanHeart,
} satisfies Record<DirectionId, unknown>;
