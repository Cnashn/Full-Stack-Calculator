import type { KeyVariant } from '../keys'

const VARIANT_CLASSES: Record<KeyVariant, string> = {
  digit: 'bg-gray-800 text-gray-50 hover:bg-gray-700',
  function: 'bg-gray-700 text-gray-50 hover:bg-gray-600',
  operator: 'bg-amber-500 text-gray-950 hover:bg-amber-400',
  equals: 'bg-emerald-500 text-gray-950 hover:bg-emerald-400',
}

interface ButtonProps {
  label: string
  name: string
  variant: KeyVariant
  wide?: boolean
  dimmed?: boolean
  onPress: () => void
}

export function Button({ label, name, variant, wide = false, dimmed = false, onPress }: ButtonProps) {
  return (
    <button
      type="button"
      aria-label={name}
      aria-disabled={dimmed || undefined}
      onClick={onPress}
      className={`min-h-14 rounded-xl text-2xl font-medium transition select-none active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${VARIANT_CLASSES[variant]} ${wide ? 'col-span-3' : ''} ${dimmed ? 'opacity-50' : ''}`}
    >
      {label}
    </button>
  )
}
