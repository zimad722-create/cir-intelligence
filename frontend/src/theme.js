/**
 * theme.js — Design tokens Leyton
 * Inspiré du design system de la collègue (orange Leyton, fond beige/blanc, corporate)
 * Utilisé dans tous les composants React
 */

export const T = {
  // Couleurs principales
  bg:         'bg-[#F6F3EE]',          // fond beige chaud
  card:       'bg-white',              // carte blanche
  border:     'border-[#E5E0D8]',      // bordure discrète
  text:       'text-[#111827]',        // texte encre
  muted:      'text-[#6B7280]',        // gris neutre
  orange:     'text-[#F25C19]',        // orange Leyton
  orangeBg:   'bg-[#F25C19]',          // fond orange
  orangeHover:'hover:bg-[#D84A10]',    // orange hover
  orangeSoft: 'bg-[#FFF3ED]',          // orange très clair
  orangeBorder:'border-[#F25C19]',

  // Statuts
  green:      'text-[#15803d]',
  greenSoft:  'bg-[#f0fdf4]',
  greenBorder:'border-[#15803d]',
  amber:      'text-[#b45309]',
  amberSoft:  'bg-[#fffbeb]',
  red:        'text-[#b91c1c]',
  redSoft:    'bg-[#fdecec]',
  redBorder:  'border-[#b91c1c]',

  // Radius & shadow
  radius:     'rounded-xl',
  radiusSm:   'rounded-lg',
  shadow:     'shadow-[0_4px_20px_rgba(0,0,0,0.04)]',

  // Boutons
  btnPrimary: 'bg-[#F25C19] hover:bg-[#D84A10] text-white font-semibold rounded-xl px-5 py-2.5 transition-colors shadow-[0_4px_12px_rgba(242,92,25,0.25)]',
  btnGhost:   'bg-[#EDE8DC] hover:bg-[#E0D8C7] text-[#111827] font-semibold rounded-xl px-5 py-2.5 transition-colors',
  btnOutline: 'border border-[#E5E0D8] bg-white hover:bg-[#F6F3EE] text-[#111827] font-semibold rounded-xl px-5 py-2.5 transition-colors',

  // Input
  input:      'w-full px-4 py-2.5 border border-[#E5E0D8] rounded-xl bg-white text-[#111827] placeholder-[#9CA3AF] text-sm outline-none focus:border-[#F25C19] focus:ring-1 focus:ring-[#F25C19] transition-colors',

  // Badge
  badgeOrange:'bg-[#FFF3ED] text-[#F25C19] font-semibold text-xs px-3 py-1 rounded-full',
  badgeGreen: 'bg-[#f0fdf4] text-[#15803d] font-semibold text-xs px-3 py-1 rounded-full',
  badgeAmber: 'bg-[#fffbeb] text-[#b45309] font-semibold text-xs px-3 py-1 rounded-full',
  badgeRed:   'bg-[#fdecec] text-[#b91c1c] font-semibold text-xs px-3 py-1 rounded-full',
  badgeGray:  'bg-[#EDE8DC] text-[#6B7280] font-semibold text-xs px-3 py-1 rounded-full',
}
