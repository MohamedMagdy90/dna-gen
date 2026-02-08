'use client'

import { useTheme } from '@/hooks/useTheme'

interface LogoProps {
  className?: string
  width?: number
  height?: number
}

export function Logo({ className = '', width = 200, height = 60 }: LogoProps) {
  const { theme, mounted } = useTheme()

  if (!mounted) {
    return (
      <div className={className} style={{ width: `${width}px`, height: `${height}px` }}>
        <div className="w-full h-full bg-muted/20 animate-pulse rounded" />
      </div>
    )
  }

  // Use local logo files from public folder
  const logoSrc = theme === 'dark'
    ? '/logos/dna-gen-dark.png'
    : '/logos/dna-gen-light.png'

  return (
    <div className={className} style={{ width: `${width}px`, height: `${height}px` }}>
      <img
        src={logoSrc}
        alt="DNA GEN"
        className="w-auto h-full object-contain"
        style={{ maxWidth: `${width}px`, maxHeight: `${height}px` }}
      />
    </div>
  )
}
