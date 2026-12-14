import { notFound } from 'next/navigation';

// The address proxy.ts sends an unknown docs address to. It calls notFound()
// as it is prerendered, so the answer is stored with a 404 before any of it
// is streamed, and the docs' not-found page (../not-found.tsx) is shown.

export default function Missing(): never {
  notFound();
}
