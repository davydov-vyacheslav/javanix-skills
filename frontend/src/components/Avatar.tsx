import { useState } from 'react'

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean)
  return (parts.length > 1 ? parts[0]![0]! + parts[1]![0]! : (parts[0] ?? '?').slice(0, 2)).toUpperCase()
}

/** The user's picture; initials when there is none or it fails to load. */
export function Avatar({ name, url }: { name: string; url?: string | null }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null)
  if (url && failedUrl !== url) {
    return (
      <img src={url} alt="" className="size-10 shrink-0 rounded-full object-cover" onError={() => setFailedUrl(url)} />
    )
  }
  return (
    <span
      aria-hidden="true"
      data-testid="avatar-initials"
      className="bg-line text-fg flex size-10 shrink-0 items-center justify-center rounded-full text-sm font-semibold"
    >
      {initials(name)}
    </span>
  )
}
