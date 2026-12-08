import type { Metadata } from 'next';
import { XCallback } from './XCallback';

export const metadata: Metadata = {
  title: 'Sign In with X · Offlane',
};

export default function XCallbackPage() {
  return <XCallback />;
}
