/**
 * Map d'icônes centrale (lucide-react).
 *
 * Une icône = un sens, cohérent dans toute l'app. On référence toujours via
 * `icons.<sens>` plutôt que d'importer Lucide en direct, pour garantir la
 * cohérence. Trait 1.75px, taille 18px par défaut (réglage optique soigné).
 */
'use client';

import { forwardRef } from 'react';
import {
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Ban,
  BarChart3,
  Bell,
  Bot,
  Calendar,
  Check,
  CheckCircle2,
  CheckSquare,
  Ellipsis,
  FileEdit,
  GitBranch,
  ListChecks,
  UserCheck,
  Wand2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CircleAlert,
  Clock,
  Columns2,
  Maximize2,
  Minimize2,
  MoveHorizontal,
  Printer,
  RotateCw,
  ScrollText,
  Command as CommandIcon,
  Download,
  Eye,
  FileText,
  Filter,
  FolderOpen,
  FolderTree,
  Inbox,
  Languages,
  LayoutDashboard,
  Loader2,
  Lock,
  LogOut,
  Mail,
  MapPin,
  Menu,
  Moon,
  Network,
  Pencil,
  PanelLeftClose,
  PanelLeftOpen,
  Plus,
  QrCode,
  RefreshCw,
  RotateCcw,
  ScanLine,
  Search,
  Send,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  Tags,
  Trash2,
  Upload,
  Users,
  Wrench,
  X,
  ZoomIn,
  ZoomOut,
  type LucideIcon,
  type LucideProps,
} from 'lucide-react';

export type { LucideIcon };

/**
 * Icône directionnelle (flèche, chevron, panneau latéral) : retournée à l'horizontale en arabe
 * (`dir="rtl"`), pour qu'elle pointe toujours dans le sens de lecture. Les autres icônes ne
 * changent pas.
 */
function flipInRtl(Icon: LucideIcon): LucideIcon {
  const Flipped = forwardRef<SVGSVGElement, LucideProps>(({ className, ...props }, ref) => (
    <Icon ref={ref} {...props} className={className ? `${className} rtl:-scale-x-100` : 'rtl:-scale-x-100'} />
  ));
  Flipped.displayName = `FlipInRtl(${Icon.displayName ?? 'Icon'})`;
  return Flipped as LucideIcon;
}

/** Props par défaut appliquées partout (sauf override ponctuel). */
export const iconDefaults = { size: 18, strokeWidth: 1.75 } as const;

/** Map sémantique : le nom décrit le sens métier, pas le glyphe. */
export const icons = {
  // Navigation principale
  dashboard: LayoutDashboard,
  analytics: BarChart3,
  intercalaires: QrCode,
  acquisition: Inbox,
  search: Search,
  settings: Settings,
  tune: SlidersHorizontal,
  admin: Wrench,

  // Référentiels (Paramétrage)
  geolocalisation: MapPin,
  classification: Network,
  dossier: FolderOpen,
  documentType: Tags,
  users: Users,
  roles: ShieldCheck,

  // Objets métier
  document: FileText,
  archive: Archive,
  qr: QrCode,
  scan: ScanLine,
  folderTree: FolderTree,
  dates: Calendar,

  // Docu-Courriers
  mail: Mail,
  send: Send,
  notifications: Bell,
  organigramme: Network,

  // Actions
  add: Plus,
  edit: Pencil,
  delete: Trash2,
  download: Download,
  upload: Upload,
  view: Eye,
  filter: Filter,
  reset: RotateCcw,
  refresh: RefreshCw,
  logout: flipInRtl(LogOut),
  lock: Lock,
  close: X,
  menu: Menu,
  command: CommandIcon,
  collapse: flipInRtl(PanelLeftClose),
  expand: flipInRtl(PanelLeftOpen),
  languages: Languages, // sélecteur de langue
  more: Ellipsis, // « Plus d'actions » (menu de ligne)
  disable: Ban, // désactiver (cercle barré)

  // États / statuts
  validated: CheckCircle2,
  pending: Clock,
  check: Check,
  alert: CircleAlert,
  spinner: Loader2,
  sparkle: Sparkles,

  // Types d'étape d'un workflow (mêmes glyphes que `step-visuals.tsx`)
  stepForm: FileEdit,
  stepGeneration: Wand2,
  stepChecklist: ListChecks,
  stepAssignment: UserCheck,
  stepValidation: CheckSquare,
  stepDecision: GitBranch,
  stepAgent: Bot,

  // Visionneuse PDF
  zoomIn: ZoomIn,
  zoomOut: ZoomOut,
  fitWidth: MoveHorizontal,
  fitPage: ScrollText,
  rotateLeft: RotateCcw,
  rotateRight: RotateCw,
  print: Printer,
  fullscreen: Maximize2,
  fullscreenExit: Minimize2,
  thumbnails: Columns2,

  // Direction
  chevronRight: flipInRtl(ChevronRight),
  chevronLeft: flipInRtl(ChevronLeft),
  chevronUp: ChevronUp,
  chevronDown: ChevronDown,
  arrowRight: flipInRtl(ArrowRight),
  arrowLeft: flipInRtl(ArrowLeft),
  arrowUp: ArrowUp,
  arrowDown: ArrowDown,

  // Thème
  light: Sun,
  dark: Moon,
} satisfies Record<string, LucideIcon>;

export type IconName = keyof typeof icons;
