import { LiveProof } from './LiveAccount';
import type { LiveProps } from './LiveTasks';
export type ProofKind = 'Photo' | 'Receipt' | 'Signature' | 'OTP';
export function ProofScreen(props: LiveProps) {
  return <LiveProof {...props} />;
}
