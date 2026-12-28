import { Redirect } from 'expo-router';
import { appEntry } from '../src/lib/appAudience';

export default function LegacyPreview() {
  return <Redirect href={appEntry} />;
}
