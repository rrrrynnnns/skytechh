import fs from 'node:fs';
import path from 'node:path';
import { NextResponse } from 'next/server';

export function GET() {
  const faviconPath = path.join(process.cwd(), 'public', 'sky-tech-favicon.png');
  const file = fs.readFileSync(faviconPath);

  return new NextResponse(file, {
    headers: {
      'Content-Type': 'image/png',
      'Cache-Control': 'public, max-age=86400',
    },
  });
}
