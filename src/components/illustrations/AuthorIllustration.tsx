export function AuthorIllustration({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 200 200" className={`block flex-none ${className}`}>
      <defs>
        <clipPath id="author-clip">
          <circle cx="100" cy="100" r="96" />
        </clipPath>
      </defs>
      <circle cx="100" cy="100" r="96" fill="#DAF2C8" />
      <path
        clipPath="url(#author-clip)"
        d="M124 0 C100 60 152 122 130 200 L200 200 L200 0 Z"
        fill="#C4F2F7"
      />
      <path
        d="M150 50 L154 41 M159 58 L167 51 M164 68 L174 66"
        fill="none"
        stroke="#0E7C8A"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <g
        clipPath="url(#author-clip)"
        stroke="#1E1E1C"
        strokeWidth="3"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <path
          d="M42 162 C53 130 48 50 100 48 C152 50 147 130 158 162 Z"
          fill="#1E1E1C"
        />
        <path
          d="M38 204 C42 166 68 150 100 150 C132 150 158 166 162 204 Z"
          fill="#FFFFFF"
        />
        <path d="M84 153 L92 169 L100 162 L108 169 L116 153" fill="none" />
        <path d="M100 164 V190" fill="none" />
      </g>
      <rect x="91" y="128" width="18" height="24" fill="#FFFFFF" />
      <path
        d="M91 130 V150 M109 130 V150"
        stroke="#1E1E1C"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <circle
        cx="100"
        cy="98"
        r="40"
        fill="#FFFFFF"
        stroke="#1E1E1C"
        strokeWidth="3"
      />
      <path
        d="M49 152 C53 112 50 50 100 48 C150 50 147 112 151 152 L136 152 L136 89 L64 89 L64 152 Z"
        fill="#1E1E1C"
        stroke="#1E1E1C"
        strokeWidth="3"
        strokeLinejoin="round"
      />
      <circle cx="86" cy="104" r="4" fill="#1E1E1C" />
      <circle cx="114" cy="104" r="4" fill="#1E1E1C" />
      <ellipse cx="76" cy="116" rx="6" ry="3.5" fill="#F7CDBE" />
      <ellipse cx="124" cy="116" rx="6" ry="3.5" fill="#F7CDBE" />
      <path
        d="M93 118 Q100 124 107 118"
        fill="none"
        stroke="#1E1E1C"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <g
        clipPath="url(#author-clip)"
        stroke="#1E1E1C"
        strokeWidth="3"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="40" y="132" width="36" height="42" rx="5" fill="#FFFFFF" />
        <rect x="50" y="127" width="16" height="9" rx="3" fill="#FFFFFF" />
        <path d="M46 148 L50 152 L56 145" fill="none" stroke="#3F7F22" />
        <path d="M61 149 H70" />
        <path d="M46 162 L50 166 L56 159" fill="none" stroke="#3F7F22" />
        <path d="M61 163 H65" />
        <path d="M69 180 L62 187" strokeWidth="6" />
        <circle cx="76" cy="172" r="9.5" fill="#C4F2F7" />
        <path d="M116 144 H160 L154 174 H110 Z" fill="#FFFFFF" />
        <path d="M100 178 H152" />
        <path
          d="M129 153 L123 159 L129 165 M141 153 L147 159 L141 165 M137 151 L133 167"
          fill="none"
          stroke="#0E7C8A"
        />
      </g>
    </svg>
  )
}
