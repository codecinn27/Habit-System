import type { ReactNode } from 'react'
import campUrl from '../assets/sprites/camp.png'

function Frame({ title, children }: { title: string; children: ReactNode }): ReactNode {
  return (
    <main className="flex-1 overflow-auto p-8">
      <h1 className="mb-4 font-pixel text-2xl">{title}</h1>
      {children}
    </main>
  )
}

export function Camp(): ReactNode {
  return (
    <Frame title="Camp">
      <img
        src={campUrl}
        alt="Your camp"
        className="sprite w-[1200px] max-w-full"
        style={{ imageRendering: 'pixelated' }}
      />
      <p className="mt-4 text-muted">
        The camp scene, skills and today&apos;s summary arrive with the Camp feature.
      </p>
    </Frame>
  )
}

export function Soon({ title, feature }: { title: string; feature: string }): ReactNode {
  return (
    <Frame title={title}>
      <p className="text-muted">Arrives with the {feature} feature.</p>
    </Frame>
  )
}
