/**
 * Convert an image to a shade grid (0-4).
 * 0 = background (space)
 * 1 = very light  → "." "," chars
 * 2 = medium      → fill word chars
 * 3 = dark        → "/" "|" "\" chars
 * 4 = very dark   → "@" "#" "%" chars
 *
 * This multi-level approach creates visible depth and shape instead of
 * flat binary fill that looks like a solid rectangle.
 */
export async function imageToShadeGrid(
  file: File,
  width: number,
  height: number,
  invert = false
): Promise<number[][]> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);

      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext("2d")!;

      // White background so transparent areas = background
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, width, height);
      ctx.drawImage(img, 0, 0, width, height);

      const { data } = ctx.getImageData(0, 0, width, height);

      // First pass: raw brightness
      const brightness: number[][] = [];
      const alpha: number[][] = [];
      for (let y = 0; y < height; y++) {
        const brow: number[] = [];
        const arow: number[] = [];
        for (let x = 0; x < width; x++) {
          const i = (y * width + x) * 4;
          arow.push(data[i + 3]);
          brow.push(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]);
        }
        brightness.push(brow);
        alpha.push(arow);
      }

      // Second pass: determine background threshold from corners/border pixels
      // (handles images that don't use pure white backgrounds)
      const borderBrights: number[] = [];
      for (let x = 0; x < width; x++) {
        borderBrights.push(brightness[0][x], brightness[height - 1][x]);
      }
      for (let y = 1; y < height - 1; y++) {
        borderBrights.push(brightness[y][0], brightness[y][width - 1]);
      }
      borderBrights.sort((a, b) => b - a);
      // Use 80th percentile of border brightness as "background" floor
      const bgThreshold = borderBrights[Math.floor(borderBrights.length * 0.2)] ?? 220;

      // Third pass: classify each pixel into shade levels
      const shades: number[][] = Array.from({ length: height }, () =>
        new Array(width).fill(0)
      );

      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          const a = alpha[y][x];
          const b = brightness[y][x];

          // Fully transparent = background
          if (a < 32) {
            shades[y][x] = 0;
            continue;
          }

          let v = invert ? (255 - b) : b;

          // Pixels close to background brightness = background
          if (v >= bgThreshold - 10) {
            shades[y][x] = 0;
            continue;
          }

          // Map remaining pixels to shade levels 1-4
          // Invert: darker original = higher shade level
          const darkness = 255 - v;
          if (darkness < 50) shades[y][x] = 1;
          else if (darkness < 110) shades[y][x] = 2;
          else if (darkness < 180) shades[y][x] = 3;
          else shades[y][x] = 4;
        }
      }

      // Flood fill: mark reachable-from-border shade-0 cells as "true background"
      // Enclosed shade-0 cells (holes) → promote to shade 1
      const isBg = floodFillBackground(shades, width, height);

      for (let y = 0; y < height; y++) {
        for (let x = 0; x < width; x++) {
          if (shades[y][x] === 0 && !isBg[y][x]) {
            shades[y][x] = 1; // enclosed hole → faint fill
          }
        }
      }

      resolve(shades);
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Failed to load image"));
    };

    img.src = url;
  });
}

function floodFillBackground(
  shades: number[][],
  width: number,
  height: number
): boolean[][] {
  const visited: boolean[][] = Array.from({ length: height }, () =>
    new Array(width).fill(false)
  );
  const queue: [number, number][] = [];

  for (let x = 0; x < width; x++) {
    if (shades[0][x] === 0) queue.push([0, x]);
    if (shades[height - 1][x] === 0) queue.push([height - 1, x]);
  }
  for (let y = 1; y < height - 1; y++) {
    if (shades[y][0] === 0) queue.push([y, 0]);
    if (shades[y][width - 1] === 0) queue.push([y, width - 1]);
  }

  while (queue.length > 0) {
    const [y, x] = queue.pop()!;
    if (y < 0 || y >= height || x < 0 || x >= width) continue;
    if (visited[y][x] || shades[y][x] !== 0) continue;
    visited[y][x] = true;
    queue.push([y + 1, x], [y - 1, x], [y, x + 1], [y, x - 1]);
  }

  return visited;
}
