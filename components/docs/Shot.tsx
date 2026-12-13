import { showsDrafts } from '@/lib/docs/drafts';
import { getShot, shotUrl } from '@/lib/docs/shots';
import { ShotZoom } from './ShotZoom';

// <Shot id="main-window" alt="…" caption="…">: a screenshot from
// content/shots.json, drawn at its size in points on a soft frame. The alt
// text is required, as a page is read aloud as often as it is looked at; a
// page without one stops the build. A picture that hasn't been taken yet is
// a quiet placeholder where drafts are shown, so the gap is seen, and
// nothing at all in production.

interface ShotProps {
  readonly id: string;
  readonly alt: string;
  readonly caption?: string;
}

export function Shot({ id, alt, caption }: ShotProps) {
  if (typeof alt !== 'string' || alt.trim() === '') {
    throw new Error(`<Shot id=${JSON.stringify(id)}> has no alt text; say what the picture shows.`);
  }
  const shot = getShot(id);

  if (!shot) {
    if (!showsDrafts()) return null;
    return (
      <figure className="my-8">
        <div className="flex aspect-[16/9] flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-line px-6 text-center text-sm text-ink-soft">
          <span className="font-medium">No picture yet: {id}</span>
          <span className="max-w-sm">{alt}</span>
        </div>
        {caption && <figcaption className="mt-3 text-center text-sm text-ink-soft">{caption}</figcaption>}
      </figure>
    );
  }

  return (
    <figure className="my-8">
      <div className="flex justify-center rounded-2xl border border-hairline bg-card p-3 sm:p-6">
        <ShotZoom src={shotUrl(shot)} alt={alt} width={shot.width} height={shot.height} />
      </div>
      {caption && <figcaption className="mt-3 text-center text-sm text-ink-soft">{caption}</figcaption>}
    </figure>
  );
}
