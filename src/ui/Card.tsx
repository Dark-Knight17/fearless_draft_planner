import type { ReactNode } from 'react'
import { getCardClasses, type CardVariant } from './cardClasses'

export interface CardHeading {
  id: string
  level: 2 | 3 | 4
  children: ReactNode
}

export interface CardProps {
  variant?: CardVariant
  as?: 'section' | 'div' | 'li'
  heading?: CardHeading
  className?: string
  children: ReactNode
}

export function Card({
  variant = 'filled',
  as = 'div',
  heading,
  className,
  children,
}: CardProps) {
  const baseClasses = getCardClasses(variant)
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

  const Tag = as
  return <Tag className={combinedClasses}>{children}</Tag>
}
