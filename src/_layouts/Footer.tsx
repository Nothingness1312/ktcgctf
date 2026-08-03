import React from 'react'
import APP from '@/config'
import { VERSION, BUILD_TIME } from '@/version'
import { Github, Coffee, Code2, Shield } from 'lucide-react'

const GROUND = '#07111d'
const TEXT = '#F3EFE3'
const TEXT_DIM = 'rgba(243, 239, 227, 0.72)'
const PINE = '#33513F'
const FLAG_RED = '#C1442D'
const TRAIL_GOLD = '#C98A2C'
const HAIRLINE = 'rgba(243, 239, 227, 0.12)'

const TAG_CARD = 'group flex items-center gap-3 rounded-xl border px-3 py-3 transition-colors'

const Footer: React.FC = () => {
  return (
    <footer className="relative z-10 mt-auto w-full border-t border-slate-800/70 bg-[radial-gradient(circle_at_top_left,rgba(51,81,63,0.18),transparent_34%),linear-gradient(135deg,#07111d_0%,#0f172a_100%)] text-slate-200">
      <div className="flex h-[3px] w-full" aria-hidden="true">
        <div className="flex-1" style={{ background: PINE }} />
        <div className="flex-1" style={{ background: TRAIL_GOLD }} />
        <div className="flex-1" style={{ background: FLAG_RED }} />
      </div>

      <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 lg:px-8 lg:py-10">
        <div className="grid gap-8 lg:grid-cols-[1.15fr_0.85fr_0.95fr] lg:items-start">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-slate-700/70 bg-slate-900/70 px-3 py-1.5">
              <Shield className="h-4 w-4" style={{ color: TRAIL_GOLD }} />
              <span className="text-[10px] font-semibold uppercase tracking-[0.24em] text-slate-300">
                Field operations
              </span>
            </div>

            <div>
              <h2 className="text-2xl font-serif font-black uppercase tracking-tight" style={{ color: TEXT }}>
                {APP.fullName}
              </h2>
              <p className="mt-2 max-w-xl text-sm leading-7" style={{ color: TEXT_DIM }}>
                {APP.description}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.22em]">
              <span className="rounded-full border border-[rgba(51,81,63,0.35)] bg-[rgba(51,81,63,0.16)] px-2.5 py-1" style={{ color: PINE }}>
                v{VERSION}
              </span>
              <span className="text-slate-500">built {BUILD_TIME.split('T')[0]}</span>
            </div>
          </div>

          <div className="flex flex-col items-start gap-4 lg:pt-2">
            <div className="flex flex-wrap gap-2 text-[11px] font-semibold uppercase tracking-[0.22em]" style={{ color: TEXT_DIM }}>
              <a href={APP.nxctf.nxctf_url} className="transition-colors hover:text-[#E3B04F]">Site</a>
              <a href={APP.nxctf.nxctf_github} className="transition-colors hover:text-[#E3B04F]">Repo</a>
              <a href={APP.nxctf.nxctf_docs} className="transition-colors hover:text-[#E3B04F]">Docs</a>
              <a href={APP.links.discord} className="transition-colors hover:text-[#E3B04F]">Discord</a>
            </div>

            <a
              href={APP.nxctf.nxctf_donation}
              target="_blank"
              rel="noopener"
              className="inline-flex items-center gap-2 rounded-full px-4 py-2 text-[11px] font-bold uppercase tracking-[0.2em] transition-transform hover:-translate-y-0.5"
              style={{
                background: TRAIL_GOLD,
                color: '#07111d',
              }}
            >
              <Coffee size={14} />
              Support dev
            </a>
          </div>

          <div className="flex flex-col items-start gap-3 lg:items-end lg:pt-2">
            <a
              href={APP.nxctf.nxctf_github_org}
              target="_blank"
              className={TAG_CARD}
              style={{ borderColor: HAIRLINE, background: 'rgba(15, 23, 42, 0.7)' }}
              title="Organization"
            >
              <div className="rounded-lg p-1.5" style={{ background: `${PINE}1F`, color: PINE }}>
                <Github size={16} />
              </div>
              <div className="flex flex-col leading-none">
                <span className="text-[9px] font-semibold uppercase tracking-[0.2em]" style={{ color: TEXT_DIM }}>Org</span>
                <span className="mt-1 text-sm font-semibold" style={{ color: TEXT }}>{APP.nxctf.nxctf_title}</span>
              </div>
            </a>

            <a
              href={APP.nxctf.nxctf_author}
              target="_blank"
              className={TAG_CARD}
              style={{ borderColor: HAIRLINE, background: 'rgba(15, 23, 42, 0.7)' }}
            >
              <div className="rounded-lg p-1.5" style={{ background: `${PINE}1F`, color: PINE }}>
                <Code2 size={15} />
              </div>
              <div className="flex flex-col leading-none">
                <span className="text-[9px] font-semibold uppercase tracking-[0.2em]" style={{ color: TEXT_DIM }}>Creator</span>
                <span className="mt-1 text-sm font-semibold" style={{ color: TEXT }}>Aria Fatah</span>
              </div>
            </a>
          </div>
        </div>
      </div>
    </footer>
  )
}

export default Footer