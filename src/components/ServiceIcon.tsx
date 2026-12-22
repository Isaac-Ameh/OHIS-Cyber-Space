import {
  BarChart3,
  Code2,
  FileText,
  Globe,
  GraduationCap,
  Laptop,
  Mail,
  Palette,
  UserCheck,
} from 'lucide-react';
import type { ServiceItem } from '../data/types';

export function ServiceIcon({
  iconKey,
  className = 'w-5 h-5',
}: {
  iconKey: ServiceItem['iconKey'];
  className?: string;
}) {
  switch (iconKey) {
    case 'how_to_reg':
      return <UserCheck className={className} aria-hidden="true" />;
    case 'description':
      return <FileText className={className} aria-hidden="true" />;
    case 'code':
      return <Code2 className={className} aria-hidden="true" />;
    case 'school':
      return <GraduationCap className={className} aria-hidden="true" />;
    case 'palette':
      return <Palette className={className} aria-hidden="true" />;
    case 'laptop':
      return <Laptop className={className} aria-hidden="true" />;
    case 'globe':
      return <Globe className={className} aria-hidden="true" />;
    case 'analytics':
      return <BarChart3 className={className} aria-hidden="true" />;
    case 'mail':
    default:
      return <Mail className={className} aria-hidden="true" />;
  }
}
