import type { ReactNode, Ref } from 'react'
import {
  getCardClasses,
  type CardPadding,
  type CardSurface,
  type CardVariant,
} from './cardClasses'

export interface CardHeading {
  id: string
  level: 2 | 3 | 4
  children: ReactNode
}

export interface CardProps {
  variant?: CardVariant
  padding?: CardPadding
  surface?: CardSurface
  as?: 'section' | 'div' | 'li'
  heading?: CardHeading
  className?: string
  children: ReactNode
  ref?: Ref<HTMLDivElement>
}

export function Card({
  variant = 'filled',
  padding = 'default',
  surface = 'default',
  as = 'div',
  heading,
  className,
  children,
  ref,
}: CardProps) {
  const baseClasses = getCardClasses(variant, { padding, surface })
  const combinedClasses = className ? `${baseClasses} ${className}` : baseClasses

  if (heading) {
    const HeadingTag = `h${heading.level}` as const
    return (
      <section aria-labelledby={heading.id} className={combinedClasses}>
        <HeadingTag id={heading.id} className="text-title-medium text-on-surface">
          {heading.children}
        </HeadingTag>
        {children}
      </section>
    )
  }

  if (as === 'div') {
    return (
      <div ref={ref} className={combinedClasses}>
        {children}
      </div>
    )
  }

  const Tag = as
  return <Tag className={combinedClasses}>{children}</Tag>
}
