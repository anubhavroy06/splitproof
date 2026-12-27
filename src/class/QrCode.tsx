import qrcode from 'qrcode-generator'

/** Drawn on this device. The link is never sent to an image service. */
export function QrCode({ link }: { link: string }) {
  const code = qrcode(0, 'M')
  code.addData(link)
  code.make()
  const size = code.getModuleCount()
  let path = ''
  for (let row = 0; row < size; row++) {
    for (let column = 0; column < size; column++) if (code.isDark(row, column)) path += `M${column + 4} ${row + 4}h1v1h-1z`
  }
  return (
    <svg viewBox={`0 0 ${size + 8} ${size + 8}`} className="qr" role="img" aria-label="QR code for the join link" shapeRendering="crispEdges">
      <rect width="100%" height="100%" className="qr-paper" />
      <path d={path} className="qr-ink" />
    </svg>
  )
}
