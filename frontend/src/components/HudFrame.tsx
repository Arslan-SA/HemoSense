import type { HTMLAttributes, ReactNode } from "react"

interface HudFrameProps extends HTMLAttributes<HTMLDivElement> {
  children: ReactNode
  solid?: boolean
}

export default function HudFrame({
  children,
  className = "",
  solid = false,
  ...rest
}: HudFrameProps) {
  return (
    <div
      className={`${solid ? "framed-solid" : "framed"} ${className}`}
      {...rest}
    >
      <i className="corner tl" aria-hidden="true" />
      <i className="corner tr" aria-hidden="true" />
      <i className="corner bl" aria-hidden="true" />
      <i className="corner br" aria-hidden="true" />
      {children}
    </div>
  )
}
