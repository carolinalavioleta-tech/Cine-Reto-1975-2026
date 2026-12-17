import { Movie } from '../types';

export function MoviePosterSvg({ movie }: { movie: Movie }) {
  const { id, posterPalette } = movie;
  const bg = posterPalette.bg;
  const acc = posterPalette.accent;

  // Almodóvar Pop-Art screenprint palette accents
  const VERMILION = '#DE2636';
  const COBALT = '#1844C7';
  const ALBERO = '#F2B705';
  const FUCHSIA = '#EC4899';
  const CREAM = '#FFF6E9';
  const EMERALD = '#10B981';

  switch (id) {
    case 'la-escopeta-nacional':
      return (
        <svg viewBox="0 0 300 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <rect width="300" height="400" fill="#182C25" />
          <rect x="16" y="16" width="268" height="368" fill="none" stroke={ALBERO} strokeWidth="2.5" />
          <circle cx="150" cy="145" r="72" fill={VERMILION} />
          <path d="M150 185 C150 155 125 135 108 112 M125 135 L118 118 M150 185 C150 155 175 135 192 112 M175 135 L182 118" stroke={CREAM} strokeWidth="5" strokeLinecap="round" fill="none" />
          <line x1="82" y1="268" x2="218" y2="192" stroke={ALBERO} strokeWidth="6" strokeLinecap="round" />
          <line x1="218" y1="268" x2="82" y2="192" stroke={ALBERO} strokeWidth="6" strokeLinecap="round" />
          <rect x="122" y="284" width="56" height="38" rx="6" fill={COBALT} stroke={CREAM} strokeWidth="2" />
          <circle cx="150" cy="303" r="9" fill={ALBERO} />
        </svg>
      );

    case 'el-crimen-de-cuenca':
      return (
        <svg viewBox="0 0 300 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <rect width="300" height="400" fill="#1D1114" />
          <rect x="0" y="255" width="300" height="145" fill={COBALT} />
          <circle cx="150" cy="180" r="68" fill={VERMILION} />
          <line x1="150" y1="112" x2="150" y2="235" stroke={CREAM} strokeWidth="4" />
          <line x1="92" y1="145" x2="208" y2="132" stroke={CREAM} strokeWidth="4" />
          <path d="M78 186 Q92 204 106 186 Z" fill={ALBERO} />
          <path d="M194 172 Q208 190 222 172 Z" fill={ALBERO} />
          {[55, 102, 150, 198, 245].map((x) => (
            <rect key={x} x={x - 4} y="0" width="8" height="400" fill="#0B0608" opacity="0.65" />
          ))}
        </svg>
      );

    case 'asignatura-pendiente':
      return (
        <svg viewBox="0 0 300 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <rect width="300" height="400" fill={COBALT} />
          <circle cx="150" cy="155" r="95" fill={FUCHSIA} opacity="0.88" />
          <circle cx="105" cy="160" r="19" fill="#140D10" />
          <path d="M80 260 C80 204 130 204 130 260 Z" fill="#140D10" />
          <circle cx="195" cy="155" r="19" fill="#140D10" />
          <path d="M170 260 C170 198 220 198 220 260 Z" fill="#140D10" />
          <line x1="20" y1="258" x2="280" y2="258" stroke={ALBERO} strokeWidth="4" />
          {[35, 65, 95, 125, 155, 185, 215, 245, 265].map((x) => (
            <line key={x} x1={x} y1="258" x2={x} y2="345" stroke="#140D10" strokeWidth="4" />
          ))}
          <rect x="92" y="324" width="116" height="15" rx="3" fill={VERMILION} />
          <rect x="104" y="306" width="92" height="15" rx="3" fill={CREAM} />
        </svg>
      );

    case 'volver-a-empezar':
      return (
        <svg viewBox="0 0 300 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <rect width="300" height="400" fill="#10254D" />
          <circle cx="150" cy="155" r="80" fill={ALBERO} opacity="0.92" />
          <circle cx="150" cy="155" r="56" fill="none" stroke={VERMILION} strokeWidth="3" strokeDasharray="7 5" />
          <rect x="0" y="248" width="300" height="152" fill="#0B162D" />
          <path d="M0 248 Q75 236 150 248 T300 248" stroke={CREAM} strokeWidth="2.5" fill="none" />
          <circle cx="150" cy="195" r="10" fill={VERMILION} />
          <path d="M136 248 L143 208 L157 208 L164 248 Z" fill={VERMILION} />
        </svg>
      );

    case 'los-santos-inocentes':
      return (
        <svg viewBox="0 0 300 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <rect width="300" height="400" fill="#2A1912" />
          <circle cx="150" cy="150" r="90" fill={ALBERO} />
          <path d="M0 285 Q90 262 160 280 T300 272 L300 400 L0 400 Z" fill="#140D10" />
          <ellipse cx="75" cy="252" rx="42" ry="22" fill={EMERALD} />
          <rect x="70" y="264" width="10" height="25" fill="#140D10" />
          <path d="M112 135 Q138 108 150 132 Q162 108 188 135 Q162 128 150 144 Q138 128 112 135 Z" fill={VERMILION} />
        </svg>
      );

    case 'el-viaje-a-ninguna-parte':
      return (
        <svg viewBox="0 0 300 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <rect width="300" height="400" fill="#1A1116" />
          <path d="M0 0 L86 0 Q55 170 25 320 L0 320 Z" fill={VERMILION} />
          <path d="M300 0 L214 0 Q245 170 275 320 L300 320 Z" fill={VERMILION} />
          <circle cx="150" cy="135" r="48" fill={ALBERO} />
          <polygon points="140,185 160,185 245,400 55,400" fill={COBALT} />
          <rect x="112" y="252" width="76" height="48" rx="6" fill={FUCHSIA} stroke={CREAM} strokeWidth="2.5" />
          <path d="M138 252 L138 242 L162 242 L162 252" fill="none" stroke={ALBERO} strokeWidth="3.5" />
        </svg>
      );

    case 'amanece-que-no-es-poco':
      return (
        <svg viewBox="0 0 300 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <rect width="300" height="400" fill={COBALT} />
          <circle cx="150" cy="150" r="84" fill={ALBERO} />
          <path d="M0 240 Q80 188 165 235 T300 215 L300 400 L0 400 Z" fill={EMERALD} />
          <rect x="52" y="232" width="38" height="28" fill={CREAM} />
          <polygon points="48,232 71,215 94,232" fill={VERMILION} />
          <rect x="208" y="224" width="44" height="32" fill={CREAM} />
          <polygon points="204,224 230,206 256,224" fill={VERMILION} />
          <circle cx="122" cy="318" r="14" fill="none" stroke={CREAM} strokeWidth="4" />
          <circle cx="176" cy="318" r="14" fill="none" stroke={CREAM} strokeWidth="4" />
          <path d="M122 318 L145 292 L176 318 M142 292 L162 280" stroke={CREAM} strokeWidth="4" fill="none" />
          <rect x="148" y="298" width="34" height="16" rx="4" fill={FUCHSIA} />
        </svg>
      );

    case 'ay-carmela':
      return (
        <svg viewBox="0 0 300 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <rect width="300" height="400" fill="#1F0E15" />
          <polygon points="75,0 135,0 240,360 60,360" fill={ALBERO} opacity="0.28" />
          <path d="M60 350 L60 140 A90 90 0 0 1 240 140 L240 350" fill="none" stroke={FUCHSIA} strokeWidth="9" opacity="0.75" />
          <circle cx="150" cy="235" r="36" fill={VERMILION} />
          <circle cx="150" cy="192" r="25" fill={VERMILION} />
          <rect x="145" y="108" width="10" height="84" fill={CREAM} />
          <circle cx="150" cy="222" r="10" fill={ALBERO} />
        </svg>
      );

    case 'belle-epoque':
      return (
        <svg viewBox="0 0 300 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <rect width="300" height="400" fill="#16352C" />
          <circle cx="150" cy="120" r="82" fill={ALBERO} opacity="0.88" />
          {[75, 125, 175, 225].map((x, idx) => (
            <g key={x}>
              <path
                d={`M${x - 24} ${195 + (idx % 2) * 14} A24 20 0 0 1 ${x + 24} ${195 + (idx % 2) * 14} Z`}
                fill={[VERMILION, FUCHSIA, COBALT, CREAM][idx]}
              />
              <line x1={x} y1={195 + (idx % 2) * 14} x2={x} y2="275" stroke={CREAM} strokeWidth="2.5" />
            </g>
          ))}
          <rect x="0" y="275" width="300" height="125" fill="#0E211B" />
          <line x1="150" y1="240" x2="122" y2="345" stroke={ALBERO} strokeWidth="3.5" />
          <line x1="150" y1="240" x2="178" y2="345" stroke={ALBERO} strokeWidth="3.5" />
          <rect x="128" y="252" width="44" height="32" fill={CREAM} />
        </svg>
      );

    case 'el-dia-de-la-bestia':
      return (
        <svg viewBox="0 0 300 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <rect width="300" height="400" fill="#140A0D" />
          <circle cx="150" cy="135" r="88" fill={VERMILION} />
          <polygon points="35,340 85,120 130,130 92,340" fill={COBALT} stroke={CREAM} strokeWidth="2" />
          <polygon points="265,340 215,120 170,130 208,340" fill={COBALT} stroke={CREAM} strokeWidth="2" />
          <rect x="145" y="160" width="10" height="90" fill={ALBERO} />
          <rect x="122" y="185" width="56" height="10" fill={ALBERO} />
        </svg>
      );

    case 'todo-sobre-mi-madre':
      return (
        <svg viewBox="0 0 300 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <rect width="300" height="400" fill={COBALT} />
          <path d="M0 0 L105 0 Q65 180 45 400 L0 400 Z" fill={VERMILION} />
          <path d="M300 0 L195 0 Q235 180 255 400 L300 400 Z" fill={VERMILION} />
          <circle cx="150" cy="185" r="62" fill={EMERALD} />
          <path d="M150 218 C150 218 115 192 115 170 C115 156 128 148 140 155 C145 158 150 166 150 166 C150 166 155 158 160 155 C172 148 185 156 185 170 C185 192 150 218 150 218 Z" fill={FUCHSIA} stroke={CREAM} strokeWidth="2.5" />
        </svg>
      );

    case 'los-otros':
      return (
        <svg viewBox="0 0 300 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <rect width="300" height="400" fill="#10172A" />
          <rect x="75" y="45" width="150" height="230" fill={COBALT} stroke={ALBERO} strokeWidth="2.5" />
          <path d="M75 45 L138 45 Q115 160 75 275 Z" fill="#090D18" />
          <path d="M225 45 L162 45 Q185 160 225 275 Z" fill="#090D18" />
          <circle cx="150" cy="210" r="42" fill={ALBERO} opacity="0.28" />
          <path d="M150 182 Q158 202 150 212 Q142 202 150 182 Z" fill={ALBERO} />
          <rect x="145" y="214" width="10" height="45" fill={CREAM} />
        </svg>
      );

    case 'los-lunes-al-sol':
      return (
        <svg viewBox="0 0 300 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <rect width="300" height="400" fill="#132238" />
          <line x1="70" y1="310" x2="95" y2="85" stroke={VERMILION} strokeWidth="9" />
          <line x1="65" y1="95" x2="215" y2="75" stroke={VERMILION} strokeWidth="7" />
          <line x1="185" y1="80" x2="185" y2="165" stroke={ALBERO} strokeWidth="3" />
          <circle cx="225" cy="145" r="24" fill={ALBERO} opacity="0.45" />
          <circle cx="225" cy="145" r="8" fill={ALBERO} />
          <rect x="0" y="265" width="300" height="135" fill="#0B1424" />
          <polygon points="85,265 210,265 198,288 95,288" fill={ALBERO} />
          <rect x="115" y="246" width="60" height="19" fill={CREAM} />
        </svg>
      );

    case 'el-orfanato':
      return (
        <svg viewBox="0 0 300 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <rect width="300" height="400" fill="#141824" />
          <polygon points="245,95 0,20 0,145" fill={ALBERO} opacity="0.28" />
          <polygon points="55,270 55,175 150,130 245,175 245,270" fill={COBALT} />
          <rect x="136" y="195" width="28" height="42" fill={VERMILION} />
          <path d="M90 360 L90 285 Q150 245 210 285 L210 360" fill="none" stroke={CREAM} strokeWidth="3" />
          <circle cx="150" cy="308" r="14" fill={CREAM} />
          <circle cx="144" cy="307" r="2.5" fill="#141824" />
          <circle cx="156" cy="307" r="2.5" fill="#141824" />
        </svg>
      );

    case 'celda-211':
      return (
        <svg viewBox="0 0 300 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <rect width="300" height="400" fill="#140D10" />
          <polygon points="0,0 130,0 300,340 165,340" fill={VERMILION} opacity="0.45" />
          <rect x="65" y="45" width="170" height="310" fill={COBALT} stroke={CREAM} strokeWidth="3" />
          <rect x="108" y="95" width="84" height="34" fill="#0B090C" stroke={ALBERO} strokeWidth="2" />
          {[120, 138, 156, 174].map((x) => (
            <line key={x} x1={x} y1="103" x2={x} y2="121" stroke={CREAM} strokeWidth="3" />
          ))}
          <circle cx="212" cy="215" r="9" fill={ALBERO} />
        </svg>
      );

    case 'blancanieves':
      return (
        <svg viewBox="0 0 300 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <rect width="300" height="400" fill="#141214" />
          <rect x="28" y="40" width="244" height="320" fill="#1F1D21" stroke={CREAM} strokeWidth="2.5" />
          <circle cx="150" cy="170" r="82" fill={CREAM} />
          <path d="M90 250 Q150 205 210 250 L190 310 Q150 285 110 310 Z" fill="#141214" />
          <circle cx="150" cy="168" r="26" fill={VERMILION} />
          <path d="M150 142 Q158 128 168 132" stroke={EMERALD} strokeWidth="4" fill="none" />
        </svg>
      );

    case 'verano-1993':
      return (
        <svg viewBox="0 0 300 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <rect width="300" height="400" fill="#1B3B2B" />
          <circle cx="150" cy="145" r="80" fill={FUCHSIA} opacity="0.3" />
          {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
            <ellipse key={deg} cx="150" cy="102" rx="10" ry="24" fill={ALBERO} transform={`rotate(${deg} 150 145)`} />
          ))}
          <circle cx="150" cy="145" r="28" fill={VERMILION} />
          <rect x="145" y="173" width="10" height="160" fill={EMERALD} />
          <path d="M0 300 Q150 270 300 300 L300 400 L0 400 Z" fill="#10241A" />
        </svg>
      );

    case 'campeones':
      return (
        <svg viewBox="0 0 300 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <rect width="300" height="400" fill={COBALT} />
          <circle cx="150" cy="185" r="92" fill="none" stroke={CREAM} strokeWidth="3" />
          <line x1="20" y1="185" x2="280" y2="185" stroke={CREAM} strokeWidth="2.5" />
          <circle cx="150" cy="185" r="56" fill={ALBERO} />
          <path d="M98 165 Q150 190 202 165" fill="none" stroke={VERMILION} strokeWidth="4" />
          <path d="M98 205 Q150 180 202 205" fill="none" stroke={VERMILION} strokeWidth="4" />
          <line x1="150" y1="129" x2="150" y2="241" stroke={VERMILION} strokeWidth="4" />
        </svg>
      );

    case 'dolor-y-gloria':
      return (
        <svg viewBox="0 0 300 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <rect width="300" height="400" fill={VERMILION} />
          <circle cx="150" cy="175" r="92" fill={FUCHSIA} opacity="0.72" />
          <path d="M88 345 L88 195 A62 62 0 0 1 212 195 L212 345 Z" fill={CREAM} />
          <circle cx="150" cy="215" r="17" fill={COBALT} />
          <path d="M120 298 C120 248 180 248 180 298 Z" fill={COBALT} />
        </svg>
      );

    case 'las-ninas':
      return (
        <svg viewBox="0 0 300 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <rect width="300" height="400" fill={COBALT} />
          <rect x="65" y="135" width="170" height="108" rx="12" fill={FUCHSIA} stroke={ALBERO} strokeWidth="3" />
          <rect x="92" y="160" width="116" height="36" rx="5" fill="#140D10" />
          <circle cx="118" cy="178" r="12" fill={CREAM} />
          <circle cx="182" cy="178" r="12" fill={CREAM} />
          <path d="M90 243 Q150 315 225 270" fill="none" stroke={ALBERO} strokeWidth="3" />
        </svg>
      );

    case 'el-buen-patron':
      return (
        <svg viewBox="0 0 300 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <rect width="300" height="400" fill="#181216" />
          <circle cx="150" cy="160" r="88" fill={COBALT} opacity="0.55" />
          <rect x="145" y="110" width="10" height="175" fill={ALBERO} />
          <rect x="98" y="285" width="104" height="14" rx="3" fill={ALBERO} />
          <line x1="65" y1="158" x2="235" y2="122" stroke={CREAM} strokeWidth="4" />
          <polygon points="45,212 85,212 65,158" fill="none" stroke={ALBERO} strokeWidth="2.5" />
          <polygon points="215,176 255,176 235,122" fill="none" stroke={ALBERO} strokeWidth="2.5" />
          <rect x="42" y="212" width="46" height="10" fill={VERMILION} />
          <rect x="212" y="176" width="46" height="10" fill={EMERALD} />
        </svg>
      );

    case 'alcarras':
      return (
        <svg viewBox="0 0 300 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <rect width="300" height="400" fill="#2A1D12" />
          <circle cx="150" cy="135" r="76" fill={ALBERO} />
          <circle cx="95" cy="215" r="38" fill={EMERALD} />
          <circle cx="90" cy="204" r="7" fill={FUCHSIA} />
          <circle cx="108" cy="218" r="7" fill={VERMILION} />
          <rect x="91" y="246" width="8" height="46" fill="#5A3F29" />
          <polygon points="160,260 258,235 270,275 172,300" fill={COBALT} stroke={CREAM} strokeWidth="2" />
          <rect x="0" y="292" width="300" height="108" fill="#140D10" />
        </svg>
      );

    case 'as-bestas':
      return (
        <svg viewBox="0 0 300 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <rect width="300" height="400" fill="#14181A" />
          <circle cx="150" cy="165" r="88" fill={VERMILION} />
          <line x1="150" y1="150" x2="150" y2="310" stroke={CREAM} strokeWidth="6" />
          <line x1="150" y1="150" x2="150" y2="68" stroke={CREAM} strokeWidth="4.5" />
          <line x1="150" y1="150" x2="218" y2="192" stroke={CREAM} strokeWidth="4.5" />
          <line x1="150" y1="150" x2="82" y2="192" stroke={CREAM} strokeWidth="4.5" />
          <polygon points="0,335 110,235 220,335" fill={COBALT} />
          <polygon points="105,335 215,245 300,335" fill="#0B132B" />
        </svg>
      );

    case 'cinco-lobitos':
      return (
        <svg viewBox="0 0 300 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <rect width="300" height="400" fill={COBALT} />
          <circle cx="150" cy="135" r="66" fill={CREAM} />
          {[98, 124, 150, 176, 202].map((x, idx) => (
            <circle key={x} cx={x} cy={245 - (idx === 2 ? 12 : idx % 2 === 1 ? 6 : 0)} r="7.5" fill={ALBERO} />
          ))}
          <path d="M0 270 Q75 245 150 270 T300 270 L300 400 L0 400 Z" fill="#0C1C45" />
          <path d="M0 308 Q75 288 150 308 T300 308" fill="none" stroke={FUCHSIA} strokeWidth="3" />
        </svg>
      );

    case 'la-infiltrada':
      return (
        <svg viewBox="0 0 300 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <rect width="300" height="400" fill="#140D10" />
          <circle cx="150" cy="175" r="80" fill="none" stroke={VERMILION} strokeWidth="3" />
          <circle cx="150" cy="175" r="46" fill="none" stroke={FUCHSIA} strokeWidth="1.5" />
          <line x1="150" y1="80" x2="150" y2="270" stroke={VERMILION} strokeWidth="2" />
          <line x1="55" y1="175" x2="245" y2="175" stroke={VERMILION} strokeWidth="2" />
          <circle cx="115" cy="175" r="18" fill={COBALT} stroke={ALBERO} strokeWidth="2.5" />
          <circle cx="185" cy="175" r="18" fill={COBALT} stroke={ALBERO} strokeWidth="2.5" />
        </svg>
      );

    default:
      return (
        <svg viewBox="0 0 300 400" className="absolute inset-0 h-full w-full" aria-hidden="true">
          <rect width="300" height="400" fill={bg} />
          <circle cx="150" cy="160" r="64" fill={acc} opacity="0.88" />
        </svg>
      );
  }
}
