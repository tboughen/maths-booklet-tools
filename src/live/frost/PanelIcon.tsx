/** The Frozen Window: a small picture of each panel of the window, for round tabs and Team Packs. */
export function PanelIcon({ round, size = 26 }: { round: number; size?: number }) {
  const icons = [
    <path key="s" d="M16 2 L19.5 12 L30 12.5 L21.5 19 L24.5 29.5 L16 23.5 L7.5 29.5 L10.5 19 L2 12.5 L12.5 12Z" />,
    <path key="t" d="M16 2 L24 12 H20 L27 21 H22 L29 29 H18 V31 H14 V29 H3 L10 21 H5 L12 12 H8Z" />,
    <path key="sl" d="M3 18 H25 L29 9 L31 10 L27 22 H5 Z M2 26 H28 Q31 26 31 23 L32 24 Q32 28 28 28 H2Z M11 18 Q12 8 18 9 Q22 10 21 18Z" />,
    <path key="v" d="M2 30 V17 L8 11 L14 17 V30Z M12 30 V14 L16 3 L20 14 V30Z M18 30 V19 L24 13 L30 19 V30Z" />,
    <path key="sn" d="M16 31 A8 8 0 1 1 16.1 31 M16 17 A5.5 5.5 0 1 1 16.1 17 M11 7 H21 V5 H19 V0 H13 V5 H11Z" />,
  ];
  return <svg viewBox="0 0 32 32" width={size} height={size} aria-hidden="true" className="fw-icon">{icons[round]}</svg>;
}
