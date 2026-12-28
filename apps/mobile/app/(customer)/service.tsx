import { Redirect, useLocalSearchParams } from 'expo-router';
/** Preserve old saved links while taking customers straight into booking. */
export default function ServiceDetail() {
  const { category } = useLocalSearchParams<{ category?: string }>();
  return <Redirect href={category ? { pathname: '/(customer)/create', params: { category } } : '/(customer)/services'}/>;
}
