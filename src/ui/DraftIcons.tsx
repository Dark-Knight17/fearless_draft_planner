import { Icon } from './Icon'

export interface IconProps {
  className?: string
}

export function CheckIcon({ className = 'h-3.5 w-3.5' }: IconProps) {
  return <Icon name="check" className={className} />
}

export function BanIcon({ className = 'h-7 w-7' }: IconProps) {
  return <Icon name="block" className={className} />
}

export function LockIcon({ className = 'h-4 w-4' }: IconProps) {
  return <Icon name="lock" className={className} />
}

export function CloseIcon({ className = 'h-3.5 w-3.5' }: IconProps) {
  return <Icon name="close" className={className} />
}

export function StarFilledIcon({ className = 'h-4 w-4' }: IconProps) {
  return <Icon name="star_filled" className={className} />
}

export function StarHalfIcon({ className = 'h-4 w-4' }: IconProps) {
  return <Icon name="star_half" className={className} />
}

export function StarOutlineIcon({ className = 'h-4 w-4' }: IconProps) {
  return <Icon name="star" className={className} />
}

export function WarningIcon({ className = 'h-3.5 w-3.5' }: IconProps) {
  return <Icon name="warning" className={className} />
}
