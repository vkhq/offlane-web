'use client';

import Image from 'next/image';
import { useRef } from 'react';
import { CloseIcon } from './icons';

// A screenshot that opens larger when clicked. The larger one is a modal
// dialog: Esc, its close button or a click beside the picture closes it,
// and the focus goes back to the picture it was opened from. Each picture
// file is twice its size in points, so there is detail to see when larger.

interface ShotZoomProps {
  readonly src: string;
  readonly alt: string;
  /** The size it is drawn at on the page, in points. */
  readonly width: number;
  readonly height: number;
}

export function ShotZoom({ src, alt, width, height }: ShotZoomProps) {
  const dialog = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLButtonElement>(null);

  return (
    <>
      <button
        ref={opener}
        type="button"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
        className="block max-w-full cursor-zoom-in rounded-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ink"
      >
        <Image
          src={src}
          alt={alt}
          width={width}
          height={height}
          unoptimized
          className="h-auto max-w-full rounded-lg shadow-lift"
        />
        <span className="sr-only"> (opens larger)</span>
      </button>

      <dialog
        ref={dialog}
        aria-label={alt}
        onClose={() => opener.current?.focus()}
        onClick={(event) => {
          if (event.target === event.currentTarget) event.currentTarget.close();
        }}
        className="docs-zoom"
      >
        <button
          type="button"
          aria-label="Close"
          onClick={() => dialog.current?.close()}
          className="docs-icon-button absolute top-3 right-3 bg-card shadow-card"
        >
          <CloseIcon className="size-5" />
        </button>
        <Image
          src={src}
          alt=""
          width={width * 2}
          height={height * 2}
          unoptimized
          className="h-auto max-h-[calc(100dvh-4rem)] w-auto max-w-[calc(100vw-2rem)] rounded-lg object-contain"
        />
      </dialog>
    </>
  );
}
