import Link from 'next/link'
import { THEME_PRIMARY_TEXT_CLASS } from '@/shared/styles'

interface AuthFooterProps {
  text: string
  href: string
  linkText: string
}

export function AuthFooter({ text, href, linkText }: AuthFooterProps) {
  return (
    <p className="mt-6 w-full text-left text-sm text-slate-400">
      {text}{' '}
      <Link
        href={href}
        className="font-semibold text-slate-200 transition-colors hover:text-[#C98A2C]"
      >
        {linkText}
      </Link>
    </p>
  )
}
