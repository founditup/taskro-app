import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Body, Card, Header, Screen } from '../../src/features/customer/ui';
import { colors } from '../../src/features/customer/theme';
import { useCategories, money, LoadState } from '../../src/features/customer/live';
import { useProviders } from '../../src/features/customer/providers';

export default function BusinessDirectory() {
  const [selected, setSelected] = useState('');
  const catalog = useCategories();
  const providers = useProviders();
  const visible = providers.data?.filter(provider => !selected || provider.category_id === selected) ?? [];
  return <Screen><Header title="Local businesses" subtitle="Approved local service professionals" /><Body>Explore local expertise and services.</Body>
    <LoadState {...catalog} onRetry={catalog.refresh} />
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {[{ id: '', label: 'All categories' }, ...(catalog.data ?? []).map(item => ({ id: item.id, label: item.name.en || item.slug }))].map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityState={{ selected: selected === item.id }} onPress={() => setSelected(item.id)} style={{ padding: 12, borderRadius: 12, backgroundColor: selected === item.id ? colors.mint : colors.surface, borderWidth: 1, borderColor: selected === item.id ? colors.green : colors.line }}><Text style={{ color: colors.ink }}>{item.label}</Text></Pressable>)}
    </View>
    <LoadState {...providers} empty={!visible.length ? 'No approved providers in this category yet.' : undefined} onRetry={providers.refresh} />
    {!providers.error && visible.map(provider => <Card key={provider.id}><Text style={{ color: colors.ink, fontSize: 20, fontWeight: '700' }}>{provider.business_name}</Text><Body>{provider.short_description}</Body><Body muted>{provider.service_areas.join(', ')}</Body>{provider.starting_price_paise !== null && <Body>From {money(provider.starting_price_paise)}</Body>}{provider.provider_catalog_items.filter(item => item.review_status === 'approved').map(item => <View key={item.id}><Body>{item.title} · {money(item.price_paise)}</Body><Body muted>{item.description}</Body></View>)}</Card>)}
  </Screen>;
}
