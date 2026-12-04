import { useTheme } from '@/contexts/ThemeContext';

interface DeliveryTruckIllustrationProps {
  className?: string;
}

export function DeliveryTruckIllustration({ className }: DeliveryTruckIllustrationProps) {
  const { theme } = useTheme();
  
  // Colors based on theme
  const colors = {
    primary: theme === 'dark' ? '#60A5FA' : '#3B82F6',
    secondary: theme === 'dark' ? '#F97316' : '#E55604',
    truck: theme === 'dark' ? '#1E40AF' : '#2563EB',
    truckLight: theme === 'dark' ? '#3B82F6' : '#60A5FA',
    ground: theme === 'dark' ? '#374151' : '#E5E7EB',
    wheel: theme === 'dark' ? '#1F2937' : '#374151',
    window: theme === 'dark' ? '#93C5FD' : '#DBEAFE',
    mountain1: theme === 'dark' ? 'rgba(96, 165, 250, 0.1)' : 'rgba(191, 219, 254, 0.5)',
    mountain2: theme === 'dark' ? 'rgba(96, 165, 250, 0.15)' : 'rgba(191, 219, 254, 0.7)',
    mountain3: theme === 'dark' ? 'rgba(96, 165, 250, 0.2)' : 'rgba(191, 219, 254, 0.9)',
  };

  return (
    <svg
      className={className}
      viewBox="0 0 400 300"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      style={{ maxWidth: '100%', height: 'auto' }}
    >
      {/* Background Mountains - Kyrgyzstan landscape */}
      <path
        d="M0 220 L50 180 L100 200 L150 160 L200 180 L250 150 L300 170 L350 140 L400 160 L400 300 L0 300 Z"
        fill={colors.mountain1}
      />
      <path
        d="M0 230 L80 190 L140 210 L200 180 L260 200 L320 170 L400 190 L400 300 L0 300 Z"
        fill={colors.mountain2}
      />
      <path
        d="M0 240 L60 210 L120 230 L180 200 L240 220 L300 190 L360 210 L400 200 L400 300 L0 300 Z"
        fill={colors.mountain3}
      />

      {/* Ground/Road */}
      <rect x="0" y="250" width="400" height="50" fill={colors.ground} />
      <line x1="0" y1="250" x2="400" y2="250" stroke={colors.primary} strokeWidth="2" strokeDasharray="10 5" opacity="0.3" />

      {/* Pin/Location Icon - beside truck */}
      <g transform="translate(320, 180)">
        <circle cx="0" cy="0" r="20" fill={colors.secondary} opacity="0.2" />
        <path
          d="M0 -15 C-6 -15 -10 -11 -10 -5 C-10 2 0 15 0 15 C0 15 10 2 10 -5 C10 -11 6 -15 0 -15 Z"
          fill={colors.secondary}
        />
        <circle cx="0" cy="-5" r="4" fill="white" />
      </g>

      {/* Delivery Truck */}
      <g transform="translate(100, 160)">
        {/* Truck shadow */}
        <ellipse cx="60" cy="90" rx="80" ry="8" fill="black" opacity="0.1" />
        
        {/* Cargo area */}
        <rect x="30" y="20" width="90" height="50" rx="4" fill={colors.truck} />
        <rect x="35" y="25" width="80" height="40" rx="2" fill={colors.truckLight} opacity="0.3" />
        
        {/* AK KAGAZ branding on cargo */}
        <text x="75" y="48" fontSize="12" fontWeight="bold" fill="white" textAnchor="middle">
          AK
        </text>
        <text x="75" y="60" fontSize="10" fontWeight="600" fill={colors.secondary} textAnchor="middle">
          KAGAZ
        </text>
        
        {/* Decorative lines on cargo */}
        <line x1="40" y1="30" x2="110" y2="30" stroke="white" strokeWidth="1" opacity="0.3" />
        <line x1="40" y1="62" x2="110" y2="62" stroke="white" strokeWidth="1" opacity="0.3" />
        
        {/* Cabin */}
        <path
          d="M10 40 L30 40 L30 20 L35 15 L50 15 L50 70 L10 70 Z"
          fill={colors.truck}
        />
        
        {/* Cabin window */}
        <path
          d="M15 25 L28 25 L28 35 L15 35 Z"
          fill={colors.window}
        />
        
        {/* Cabin detail line */}
        <line x1="30" y1="45" x2="30" y2="70" stroke={colors.truckLight} strokeWidth="2" />
        
        {/* Connecting part between cabin and cargo */}
        <rect x="30" y="60" width="90" height="10" fill={colors.truck} />
        
        {/* Front bumper detail */}
        <rect x="8" y="65" width="4" height="5" rx="1" fill={colors.secondary} />
        
        {/* Wheels */}
        <g>
          {/* Front wheel */}
          <circle cx="25" cy="75" r="12" fill={colors.wheel} />
          <circle cx="25" cy="75" r="8" fill={colors.ground} />
          <circle cx="25" cy="75" r="4" fill={colors.wheel} />
          
          {/* Back wheel 1 */}
          <circle cx="85" cy="75" r="12" fill={colors.wheel} />
          <circle cx="85" cy="75" r="8" fill={colors.ground} />
          <circle cx="85" cy="75" r="4" fill={colors.wheel} />
          
          {/* Back wheel 2 */}
          <circle cx="105" cy="75" r="12" fill={colors.wheel} />
          <circle cx="105" cy="75" r="8" fill={colors.ground} />
          <circle cx="105" cy="75" r="4" fill={colors.wheel} />
        </g>
        
        {/* Headlight */}
        <circle cx="12" cy="52" r="3" fill={colors.secondary} opacity="0.8" />
        <circle cx="12" cy="52" r="2" fill="white" opacity="0.6" />
      </g>

      {/* Motion lines for dynamic feel */}
      <g opacity="0.3">
        <line x1="30" y1="200" x2="60" y2="200" stroke={colors.primary} strokeWidth="2" strokeLinecap="round" />
        <line x1="40" y1="210" x2="65" y2="210" stroke={colors.primary} strokeWidth="2" strokeLinecap="round" />
        <line x1="35" y1="220" x2="55" y2="220" stroke={colors.primary} strokeWidth="2" strokeLinecap="round" />
      </g>

      {/* Decorative dots */}
      <circle cx="350" cy="100" r="3" fill={colors.secondary} opacity="0.4" />
      <circle cx="370" cy="120" r="2" fill={colors.primary} opacity="0.3" />
      <circle cx="330" cy="130" r="2.5" fill={colors.secondary} opacity="0.3" />
      <circle cx="340" cy="150" r="2" fill={colors.primary} opacity="0.4" />
    </svg>
  );
}
