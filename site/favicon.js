/** Fita VHS simplificada (mesma de src-tauri/icons/source/icon-small.svg) com a seta na cor do tema. */
export function faviconSvg(accent) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">
    <rect x="32" y="32" width="960" height="960" rx="210" fill="#0b0b0e"/>
    <path d="M512 130v290" stroke="${accent}" stroke-width="150" stroke-linecap="round"/>
    <path d="M342 330 512 500 682 330" fill="none" stroke="${accent}" stroke-width="150" stroke-linecap="round" stroke-linejoin="round"/>
    <rect x="124" y="520" width="776" height="360" rx="60" fill="#f4efe3"/>
    <rect x="164" y="560" width="696" height="250" rx="100" fill="#17130f"/>
    <circle cx="320" cy="685" r="84" fill="#f4efe3"/>
    <circle cx="704" cy="685" r="84" fill="#f4efe3"/>
    <rect x="408" y="610" width="208" height="150" rx="24" fill="#2b5cf0"/>
  </svg>`;
}

export function faviconHref(accent) {
  return `data:image/svg+xml,${encodeURIComponent(faviconSvg(accent))}`;
}
