import { useCallback, useState } from 'react';
import { Image, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useCategories, useTasks, useLive, rows, userId, terminal, isSubmittedTask, LoadState, LiveTaskCard, money } from '../../src/features/customer/live';
import { useProviders } from '../../src/features/customer/providers';
import { requireSupabase } from '../../src/lib/supabase';
import { HomeContentCarousel, useHomeContent } from '../../src/features/content/HomeContent';
import { CategoryRail, DiscoverySearch, ServiceFilters, ServiceImageCard, discovery as d, matchesService, type ServiceFilter } from '../../src/features/customer/DiscoveryPresentation';

export default function Home() {
  const catalog = useCategories(), tasks = useTasks(), providers = useProviders();
  const content = useHomeContent('customer');
  const account = useLive(useCallback(async () => {
    const id = await userId();
    const [profiles, addresses] = await Promise.all([
      rows<{ full_name: string }>(requireSupabase().from('profiles').select('full_name').eq('id', id)),
      rows<{ label: string; address_line1: string; city: string }>(requireSupabase().from('addresses').select('label,address_line1,city').eq('user_id', id).order('is_favorite', { ascending: false }).limit(1)),
    ]); return { profile: profiles[0], address: addresses[0] };
  }, []), ['profiles', 'addresses']);
  return <CustomerHomeView catalog={catalog} tasks={tasks} providers={providers} content={content} account={account} navigate={href=>router.push(href as Href)}/>;
}
export type HomeNavigate = (href:Href)=>void;
export function CustomerHomeView({catalog,tasks,providers,content,account,navigate}:{
 catalog:ReturnType<typeof useCategories>;tasks:ReturnType<typeof useTasks>;providers:ReturnType<typeof useProviders>;content:ReturnType<typeof useHomeContent>;
 account:{data?:{profile?:{full_name:string}|undefined;address?:{label:string;address_line1:string;city:string}|undefined}|undefined;loading:boolean;error:string;refresh:()=>Promise<void>};navigate:HomeNavigate;
}) {
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ServiceFilter>('all');
  const active = tasks.data?.find(task => !terminal.includes(task.status) && isSubmittedTask(task));
  const completed = tasks.data?.filter(task => ['completed', 'payment_released', 'rated'].includes(task.status)).slice(0, 4) || [];
  const visibleServices = catalog.data?.filter(item => matchesService(item, search, filter));
  const heroes = content.slides.filter(item => item.kind === 'hero' || item.body?.attrs?.placement === 'hero');
  const address = account.data?.address;
  const location = [address?.address_line1, address?.city].filter(Boolean).join(', ') || address?.label;
  return <SafeAreaView style={s.safe}><ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={s.scroll}>
    <View style={s.hero}>
      <View style={s.header}><Text accessibilityLabel="Taskro" style={s.wordmark}>taskro<Text style={{ color: d.lime }}>.</Text></Text><View style={s.actions}>
        <Icon name="list-outline" label="My tasks" onPress={() => navigate('/(customer)/tasks')}/>
        <Icon name="notifications-outline" label="Notifications" onPress={() => navigate('/(customer)/notifications')}/>
        <Icon name="person-outline" label="Account" onPress={() => navigate('/(customer)/profile')}/>
      </View></View>
      <Pressable accessibilityRole="button" accessibilityLabel={`Change task address, ${location || 'choose a location'}`}
        onPress={() => navigate('/account?section=addresses')} style={s.address}>
        <Ionicons name="location-outline" size={20} color={d.lime}/>
        <View style={s.locationCopy}>
          <Text style={s.locationLabel}>Current location</Text>
          <Text numberOfLines={1} style={s.addressText}>{location || (account.loading ? 'Loading address…' : 'Choose a task address')}</Text>
        </View>
        <Ionicons name="chevron-down" size={16} color="#fff"/>
      </Pressable>
    </View>
    {active && !tasks.error && <Pressable accessibilityRole="button" onPress={() => navigate({ pathname: '/(customer)/track', params: { id: active.id } })} style={s.status}>
      <Ionicons name="radio-button-on" size={19} color={d.green}/>
      <Text numberOfLines={2} style={s.statusText}>{active.title}</Text>
      <Text style={s.statusAction}>{active.status === 'draft' ? 'View request' : 'Track task'}</Text>
      <Ionicons name="chevron-forward" size={18} color={d.ink}/>
    </Pressable>}
    <View style={s.content}>
      <Pressable accessibilityRole="button" accessibilityLabel="Book a task" onPress={() => navigate('/(customer)/create')} style={s.cta}>
        <Text style={s.ctaText}>Book a task</Text>
        <Ionicons name="arrow-forward" size={21} color={d.ink}/>
      </Pressable>
      <DiscoverySearch value={search} onChange={setSearch}/>
      <LoadState {...account} onRetry={account.refresh}/>
      <Section title="What do you need?" action="See all" onPress={() => navigate('/(customer)/services')}/>
      <LoadState {...catalog} empty={!catalog.data?.length ? 'Services will appear here when available.' : undefined} onRetry={catalog.refresh}/>
      {!catalog.error && <CategoryRail items={catalog.data || []} selected={null} onSelect={id => navigate(id ? { pathname: '/(customer)/create', params: { category: id } } : '/(customer)/services')}/>}
      <ServiceFilters value={filter} onChange={setFilter}/>
      <Section title="A hand with everyday" action="View all" onPress={() => navigate('/(customer)/services')}/>
      <View style={s.grid}>{!catalog.error && visibleServices?.slice(0, search.trim() ? undefined : 6).map(item => <ServiceImageCard key={item.id} item={item} onBook={()=>navigate({pathname:"/(customer)/create",params:{category:item.id}})}/>)}</View>
      {!catalog.loading && !catalog.error && !!catalog.data?.length && !visibleServices?.length ? <View style={s.note}><Text style={s.cardTitle}>No matching services</Text><Text style={s.body}>Try another search or filter.</Text></View> : null}
      {!search.trim() && <View style={s.feature}><Image source={require('../../assets/taskro-desktop/taskro-neighborhood.jpg')} style={s.featureImage}/><View style={s.featureCopy}><Text style={s.featureTitle}>A little help. A lot more day.</Text><Text style={s.heroBody}>Errands, shopping or help at home. Book a local TaskHero.</Text></View></View>}
      {heroes.length ? <HomeContentCarousel onNavigate={navigate} placements={heroes}/> : null}
      {content.promotions.length ? <HomeContentCarousel onNavigate={navigate} placements={content.promotions} compact/> : null}
      {content.error ? <Text style={s.body}>Promotions are unavailable right now. All booking services remain available.</Text> : null}
      <Pressable accessibilityRole="button" accessibilityLabel="Find TaskHeroes and ask for a quote" onPress={() => navigate('/(customer)/connection-requests')} style={s.note}>
        <Text style={s.cardTitle}>Find your TaskHero</Text><Text style={s.body}>View profiles, discuss what you need and ask for a quote before booking.</Text><Text style={s.link}>Meet TaskHeroes →</Text>
      </Pressable>
      <Section title="Around your neighbourhood" action="Explore" onPress={() => navigate('/(customer)/business')}/>
      <LoadState {...providers} empty={!providers.data?.length ? 'Local businesses will appear here once approved.' : undefined} onRetry={providers.refresh}/>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.rail}>{!providers.error && providers.data?.slice(0, 6).map(item => <Pressable key={item.id} accessibilityRole="button" accessibilityLabel={`View ${item.business_name}`} style={s.business} onPress={() => navigate('/(customer)/business')}><Ionicons name="storefront-outline" size={27} color={d.green}/><Text style={s.cardTitle}>{item.business_name}</Text><Text numberOfLines={2} style={s.body}>{item.short_description}</Text>{item.starting_price_paise != null && <Text style={s.link}>From {money(item.starting_price_paise)}</Text>}</Pressable>)}</ScrollView>
      <Section title="Your active task" action="All tasks" onPress={() => navigate('/(customer)/tasks')}/>
      <LoadState {...tasks} empty={!active ? 'Your next booking will appear here. Ready when you are.' : undefined} onRetry={tasks.refresh}/>
      {active && !tasks.error ? <Pressable accessibilityRole="button" accessibilityLabel={`Track ${active.title}`} onPress={() => navigate({ pathname: '/(customer)/track', params: { id: active.id } })}><LiveTaskCard task={active}/></Pressable> : null}
      {!tasks.error && completed.length ? <><Section title="Taken care of" action="Your history" onPress={() => navigate('/(customer)/tasks')}/><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={s.rail}>{completed.map(task => <Pressable key={task.id} accessibilityRole="button" accessibilityLabel={`View completed task ${task.title}`} style={s.business} onPress={() => navigate({ pathname: '/(customer)/track', params: { id: task.id } })}><Ionicons name="checkmark-circle" size={25} color={d.green}/><Text style={s.cardTitle}>{task.title}</Text><Text style={s.body}>Completed · Local task</Text></Pressable>)}</ScrollView></> : null}
    </View>
  </ScrollView></SafeAreaView>;
}
function Icon({ name, label, onPress }: { name: React.ComponentProps<typeof Ionicons>['name']; label: string; onPress: () => void }) { return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={s.icon}><Ionicons name={name} size={21} color={d.lime}/></Pressable>; }
function Section({ title, action, onPress }: { title: string; action: string; onPress: () => void }) { return <View style={s.section}><Text style={s.sectionTitle}>{title}</Text><Pressable accessibilityRole="button" onPress={onPress} style={s.sectionAction}><Text style={s.link}>{action}</Text></Pressable></View>; }
const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: d.green }, scroll: { flexGrow: 1, backgroundColor: '#fff' },
  hero: { paddingHorizontal: 20, paddingVertical: 14, gap: 8, backgroundColor: d.green },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  wordmark: { fontFamily: d.bold, fontSize: 32, letterSpacing: -2, color: '#fff' },
  actions: { flexDirection: 'row', gap: 2 },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  address: { alignSelf: 'flex-start', maxWidth: '100%', minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 5 },
  locationCopy: { flexShrink: 1 },
  locationLabel: { fontFamily: d.font, fontSize: 12, color: '#fff' },
  addressText: { fontFamily: d.bold, fontSize: 15, color: '#fff' },
 heroBody: { fontFamily: d.font, fontSize: 14, lineHeight: 22, color: '#fff' }, status: { minHeight: 48, backgroundColor: '#EDF5EB', borderBottomLeftRadius: 25, borderBottomRightRadius: 25, paddingHorizontal: 20, paddingVertical: 14, flexDirection: 'row', alignItems: 'center', gap: 8 }, statusText: { flex: 1, fontFamily: d.bold, fontSize: 12, color: d.ink }, statusAction: { fontFamily: d.bold, fontSize: 12, color: d.ink }, content: { padding: 20, paddingBottom: 36, gap: 18 }, section: { flexDirection: 'row', alignItems: 'center', gap: 10 }, sectionTitle: { flex: 1, fontFamily: d.bold, fontSize: 23, lineHeight: 28, letterSpacing: -.8, color: d.ink }, sectionAction: { minHeight: 44, justifyContent: 'center' }, link: { fontFamily: d.bold, fontSize: 12, color: d.green }, grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 }, body: { fontFamily: d.font, fontSize: 13, lineHeight: 20, color: d.muted }, cardTitle: { fontFamily: d.bold, fontSize: 17, lineHeight: 23, color: d.ink }, note: { gap: 8, paddingVertical: 10 }, feature: { borderRadius: 24, overflow: 'hidden', backgroundColor: d.green }, featureImage: { width: '100%', height: 190 }, featureCopy: { padding: 22, gap: 12 }, featureTitle: { fontFamily: d.bold, fontSize: 29, lineHeight: 34, letterSpacing: -.8, color: '#fff' }, cta: { alignSelf: 'center', minHeight: 48, paddingHorizontal: 24, paddingVertical: 10, gap: 8, borderRadius: 14, backgroundColor: d.lime, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, ctaText: { fontFamily: d.bold, fontSize: 15, color: d.ink }, rail: { gap: 12 }, business: { width: 220, padding: 18, borderRadius: 22, borderWidth: 1, borderColor: d.line, gap: 10 },
});
