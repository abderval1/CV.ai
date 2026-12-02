export async function getEuFlagPngBytes(): Promise<{ data: Uint8Array; type: 'png' } | null> {
  if (typeof document === 'undefined') return null;
  try {
    const width = 108;
    const height = 72;
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;

    // Official EU Blue background (#003399)
    ctx.fillStyle = '#003399';
    ctx.fillRect(0, 0, width, height);

    // 12 golden 5-pointed stars (#FFCC00) arranged in a circle
    const centerX = width / 2;
    const centerY = height / 2;
    const circleR = 24;
    const outerR = 4.6;
    const innerR = 1.85;

    ctx.fillStyle = '#FFCC00';
    for (let s = 0; s < 12; s++) {
      const starAngle = (s * 30 - 90) * (Math.PI / 180);
      const sx = centerX + circleR * Math.cos(starAngle);
      const sy = centerY + circleR * Math.sin(starAngle);

      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const a = (i * 36 - 90) * (Math.PI / 180);
        const r = i % 2 === 0 ? outerR : innerR;
        const px = sx + r * Math.cos(a);
        const py = sy + r * Math.sin(a);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
    }

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
    if (!blob) return null;
    const buf = await blob.arrayBuffer();
    return { data: new Uint8Array(buf), type: 'png' };
  } catch {
    return null;
  }
}
