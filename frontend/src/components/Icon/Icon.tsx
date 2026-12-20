import type { CSSProperties } from 'react';
import {
  ArrowUp, Badge, Briefcase, Check, CheckCircle, ChevronDown, ChevronRight,
  CircleAlert, CircleHelp, CreditCard, Grid2X2, Heart, Home, ImagePlus,
  Info, LayoutDashboard, LoaderCircle, Mail, MapPin, Package, Pencil,
  Percent, Phone, RefreshCw, Search, SearchX, Settings, Shield, ShieldCheck,
  ShoppingCart, SlidersHorizontal, Sparkles, Star, Store, Tag, ThumbsUp,
  Trash2, TrendingUp, Truck, User, UserPlus, Users, Warehouse, Wallet,
  Eye, EyeOff, FolderOpen, X, TriangleAlert, Banknote, Clock, PartyPopper,
} from 'lucide-react';

const icons = {
  account_balance_wallet: Wallet, add_photo_alternate: ImagePlus,
  admin_panel_settings: ShieldCheck, analytics: TrendingUp, arrow_upward: ArrowUp,
  auto_awesome: Sparkles, badge: Badge, briefcase: Briefcase, cancel: X,
  celebration: PartyPopper, check: Check, check_circle: CheckCircle,
  chevron_right: ChevronRight, close: X, credit_card: CreditCard,
  dashboard: LayoutDashboard, delete: Trash2, discount: Percent, edit: Pencil,
  email: Mail, error: CircleAlert, expand_more: ChevronDown, favorite: Heart,
  folder_open: FolderOpen, grid_view: Grid2X2, home: Home, info: Info,
  inventory: Package, inventory_2: Package, local_offer: Tag, local_shipping: Truck,
  location_on: MapPin, payments: Banknote, pending: Clock, people: Users,
  person: User, person_add: UserPlus, phone: Phone, progress_activity: LoaderCircle,
  recommend: ThumbsUp, refresh: RefreshCw, search: Search, 'search-x': SearchX,
  settings: Settings, shield: Shield, shopping_cart: ShoppingCart, star: Star,
  store: Store, trending_up: TrendingUp, tune: SlidersHorizontal, user: User,
  visibility: Eye, visibility_off: EyeOff, warehouse: Warehouse,
  warning: TriangleAlert, x: X,
};

interface IconProps {
  name: string;
  size?: number;
  className?: string;
  style?: CSSProperties;
  filled?: boolean;
}

export function Icon({ name, size = 24, className = '', style, filled = false }: IconProps) {
  const Component = icons[name as keyof typeof icons] ?? CircleHelp;
  return <Component size={size} strokeWidth={1.8} fill={filled ? 'currentColor' : 'none'}
    className={className} style={{ flexShrink: 0, ...style }} aria-hidden="true" focusable="false" />;
}
