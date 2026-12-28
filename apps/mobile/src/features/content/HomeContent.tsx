import { useCallback, useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useFocusEffect, router, type Href } from 'expo-router';
import { AccessibilityInfo, Animated, AppState, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { requireSupabase } from '../../lib/supabase';

type Node = { type?: string; text?: string; marks?: { type: string }[]; content?: Node[]; attrs?: Record<string, unknown> };
export type HomePlacement = {
  id: string; audience: 'customer' | 'hero'; kind: 'hero' | 'promotion';
  headline: string; subtitle: string; body: Node; image_path: string | null;
  background_hex: string; cta_label: string; cta_target: string | null; sort_order: number;
};

const destinations: Record<string, Href> = {
  book: '/(customer)/create', services: '/(customer)/services', tasks: '/(customer)/tasks',
  hero_nearby: '/hero/nearby', hero_kyc: '/hero/kyc',
};
function textColor(hex: string) {
  if (!/^#[0-9a-f]{6}$/i.test(hex)) return '#fff';
  const rgb = [1, 3, 5].map(position => parseInt(hex.slice(position, position + 2), 16) / 255);
  const luminance = rgb.map(channel => channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4);
  return .2126 * luminance[0]! + .7152 * luminance[1]! + .0722 * luminance[2]! > .45 ? '#14271d' : '#fff';
}
function imageUrl(path: string | null) {
  if (!path || !/^cms\/[a-z0-9/_-]+\.(png|jpe?g|webp|avif)$/i.test(path)) return null;
  return requireSupabase().storage.from('campaigns').getPublicUrl(path).data.publicUrl;
}

export function useHomeContent(audience: 'customer' | 'hero') {
  const [items, setItems] = useState<HomePlacement[]>([]);
  const [error, setError] = useState('');
  const refresh = useCallback(async () => {
    try {
      const response = await requireSupabase().from('home_content')
        .select('id,audience,kind,headline,subtitle,body,image_path,background_hex,cta_label,cta_target,sort_order')
        .eq('audience', audience).eq('is_published', true).order('sort_order').order('id').limit(20);
      if (response.error) throw response.error;
      setItems((response.data || []) as HomePlacement[]); setError('');
    } catch (cause) { setError(cause instanceof Error ? cause.message : 'Home content unavailable'); }
  }, [audience]);
  useFocusEffect(useCallback(() => {
    void refresh();
    const timer = setInterval(() => { if (AppState.currentState === 'active') void refresh(); }, 30000);
    return () => clearInterval(timer);
  }, [refresh]));
  const heroSlides = items.filter(item => item.kind === 'hero' || item.body?.attrs?.placement === 'hero');
  const promotions = items.filter(item => item.kind === 'promotion' && item.body?.attrs?.placement !== 'hero');
  return { slides: items, hero: items.find(item => item.kind === 'hero'), heroSlides, promotions, error, refresh };
}

/** Pass hero and promotion placements separately; compact promotions fit above local businesses. */
export function HomeContentCarousel({ placements, bookingButton = false, compact = false, onNavigate }: { placements: HomePlacement[]; bookingButton?: boolean; compact?: boolean; onNavigate?:((href:Href)=>void)|undefined }) {
  return <ContentSlideshow key={placements.map(item => item.id).join(',')} placements={placements} bookingButton={bookingButton} compact={compact} onNavigate={onNavigate}/>;
}
function ContentSlideshow({ placements, bookingButton, compact, onNavigate }: { placements: HomePlacement[]; bookingButton: boolean; compact: boolean; onNavigate?:((href:Href)=>void)|undefined }) {
  const scroller = useRef<ScrollView>(null);
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  const [active, setActive] = useState(AppState.currentState === 'active');
  const [focused, setFocused] = useState(false);
  useFocusEffect(useCallback(() => { setFocused(true); return () => setFocused(false); }, []));
  useEffect(() => {
    void AccessibilityInfo.isReduceMotionEnabled().then(setReducedMotion);
    const motion = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducedMotion);
    const app = AppState.addEventListener('change', state => setActive(state === 'active'));
    return () => { motion.remove(); app.remove(); };
  }, []);
  const go = useCallback((next: number) => {
    setIndex(next); scroller.current?.scrollTo({ x: next * width, animated: !reducedMotion });
  }, [width, reducedMotion]);
  useEffect(() => {
    if (!focused || !active || paused || reducedMotion || placements.length < 2 || !width) return;
    const timer = setTimeout(() => go((index + 1) % placements.length), 6000);
    return () => clearTimeout(timer);
  }, [focused, active, paused, reducedMotion, placements.length, width, index, go]);
  if (!placements.length) return null;
  return <View style={{ gap: 12 }} accessibilityLabel="Home promotions">
    <View onLayout={event => { const nextWidth = event.nativeEvent.layout.width; setWidth(nextWidth); scroller.current?.scrollTo({ x: index * nextWidth, animated: false }); }} style={{ overflow: 'hidden', borderRadius: 22 }}>
      <ScrollView ref={scroller} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
        onScrollBeginDrag={() => setPaused(true)} onMomentumScrollEnd={event => {
          if (width) setIndex(Math.max(0, Math.min(placements.length - 1, Math.round(event.nativeEvent.contentOffset.x / width))));
        }}>
        {width > 0 && placements.map((placement, position) => <View key={placement.id} style={{ width }} aria-hidden={index !== position} accessibilityElementsHidden={index !== position} importantForAccessibility={index === position ? 'auto' : 'no-hide-descendants'}>
          <HomeContentCard onNavigate={onNavigate} placement={placement} interactive={index === position} compact={compact} animate={focused && active && !paused && !reducedMotion && index === position}/>
        </View>)}
      </ScrollView>
    </View>
    {placements.length > 1 && <View style={styles.controls}>
      <Pressable accessibilityRole="button" accessibilityLabel="Previous promotion" style={styles.control} onPress={() => { setPaused(true); go((index - 1 + placements.length) % placements.length); }}><Text style={styles.controlText}>‹</Text></Pressable>
      <View style={styles.dots} accessibilityRole="tablist" accessibilityLabel="Promotion slides">{placements.map((item, position) => <Pressable key={item.id} accessibilityRole="tab" aria-selected={index === position} accessibilityLabel={`Show promotion ${position + 1}: ${item.headline}`} accessibilityState={{ selected: index === position }} onPress={() => { setPaused(true); go(position); }} style={styles.dotTouch}><View style={[styles.dot, index === position && styles.activeDot]}/></Pressable>)}</View>
      {!reducedMotion && <Pressable accessibilityRole="button" accessibilityLabel={paused ? 'Play promotions' : 'Pause promotions'} style={styles.control} onPress={() => setPaused(value => !value)}><Text style={{ fontSize: 12, color: '#17683f' }}>{paused ? '▶' : 'Ⅱ'}</Text></Pressable>}
      <Pressable accessibilityRole="button" accessibilityLabel="Next promotion" style={styles.control} onPress={() => { setPaused(true); go((index + 1) % placements.length); }}><Text style={styles.controlText}>›</Text></Pressable>
    </View>}
    {bookingButton && <Pressable accessibilityRole="button" onPress={()=>onNavigate?onNavigate('/(customer)/create'):router.push('/(customer)/create')} style={styles.bookButton}><Text style={styles.bookText}>Book a TaskHero</Text><Text style={styles.bookText}>↗</Text></Pressable>}
  </View>;
}

function Inline({ node, color }: { node: Node; color: string }) {
  const bold = node.marks?.some(mark => mark.type === 'bold');
  const italic = node.marks?.some(mark => mark.type === 'italic');
  if (node.type === 'hardBreak') return <Text>{'\n'}</Text>;
  return <Text style={{ color, fontWeight: bold ? '700' : '400', fontStyle: italic ? 'italic' : 'normal' }}>
    {node.text || (node.content || []).map((child, index) => <Inline key={index} node={child} color={color}/>)}
  </Text>;
}
function RichDescription({ body, color }: { body: Node; color: string }) {
  const blocks = body?.content || [];
  const renderBlock = (node: Node, key: string, prefix = ''): ReactNode => {
    if (node.type === 'bulletList' || node.type === 'orderedList') return (node.content || []).map((item, index) => renderBlock(item, `${key}-${index}`, node.type === 'bulletList' ? '• ' : `${index + 1}. `));
    const children = node.type === 'listItem' && node.content?.[0]?.type === 'paragraph' ? node.content[0].content || [] : node.content || [];
    if (!children.length) return null;
    return <Text key={key} style={[styles.body, { color, fontSize: node.type === 'heading' ? 17 : 13, fontWeight: node.type === 'heading' ? '700' : '400' }]}>{prefix}{children.map((child, index) => <Inline key={index} node={child} color={color}/>)}{'\n'}</Text>;
  };
  return <View>{blocks.map((block, index) => renderBlock(block, String(index)))}</View>;
}

function CampaignImage({ uri, label, animate }: { uri: string; label: string; animate: boolean }) {
  const [progress] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (!animate) { progress.setValue(0); return; }
    const motion = Animated.loop(Animated.sequence([
      Animated.timing(progress, { toValue: 1, duration: 3000, useNativeDriver: true }),
      Animated.timing(progress, { toValue: 0, duration: 3000, useNativeDriver: true }),
    ]));
    motion.start(); return () => motion.stop();
  }, [animate, progress]);
  return <View style={{ height: 200, overflow: 'hidden' }}><Animated.Image source={{ uri }} resizeMode="cover" accessibilityLabel={label} style={[styles.campaignImage, { transform: [{ scale: 1.04 }, { translateX: progress.interpolate({ inputRange: [0, 1], outputRange: [-4, 4] }) }] }]}/></View>;
}

export function HomeContentCard({ placement, interactive = true, compact = false, animate = false, onNavigate }: { placement: HomePlacement; interactive?: boolean; compact?: boolean; animate?: boolean; onNavigate?:((href:Href)=>void)|undefined }) {
  const color = textColor(placement.background_hex);
  const uri = imageUrl(placement.image_path);
  const category = placement.body?.attrs?.booking_category;
  const target: Href | undefined = placement.cta_target === 'book' && typeof category === 'string' && /^[a-z0-9-]{2,60}$/.test(category)
    ? { pathname: '/(customer)/create', params: { category } }
    : placement.cta_target ? destinations[placement.cta_target] : undefined;
  const editorial = placement.body?.attrs?.editorial_story === true;
  if (compact) return <View style={[styles.card, styles.compactCard, { backgroundColor: placement.background_hex }]}>
    <View style={styles.compactCopy}>
      <Text style={[styles.eyebrow, { color }]}>{editorial ? 'EDITORIAL STORY' : 'TASKRO · FEATURED'}</Text>
      <Text style={[styles.compactHeadline, { color }]}>{placement.headline}</Text>
      {placement.subtitle ? <Text style={[styles.compactSubtitle, { color }]}>{placement.subtitle}</Text> : null}
      {target && placement.cta_label ? <Pressable accessibilityRole="button" disabled={!interactive} onPress={()=>onNavigate?onNavigate(target):router.push(target)} style={[styles.button, { backgroundColor: color }]}><Text style={[styles.buttonText, { color: placement.background_hex }]}>{placement.cta_label}</Text></Pressable> : null}
    </View>
    {uri && <Image source={{ uri }} accessibilityLabel={placement.headline} resizeMode="cover" style={styles.compactImage}/>}
  </View>;
  if (placement.audience === 'customer' && uri) return <View style={styles.card}>
    <CampaignImage uri={uri} label={placement.headline} animate={animate}/>
    <View style={styles.campaignCopy}>
      <Text style={styles.campaignEyebrow}>{editorial ? 'EDITORIAL STORY' : 'EVERYDAY HELP'}</Text>
      <Text style={styles.campaignHeadline}>{placement.headline}</Text>
      {placement.subtitle ? <Text style={styles.campaignSubtitle}>{placement.subtitle}</Text> : null}
      <RichDescription body={placement.body} color="#e9f6ec"/>
      {target && placement.cta_label ? <Pressable accessibilityRole="button" disabled={!interactive} onPress={()=>onNavigate?onNavigate(target):router.push(target)} style={styles.campaignButton}><Text style={styles.campaignButtonText}>{placement.cta_label}</Text></Pressable> : null}
    </View>
  </View>;
  return <View style={[styles.card, { backgroundColor: placement.background_hex }]}>
    {uri && <Image source={{ uri }} accessibilityLabel={placement.headline} resizeMode="cover" style={styles.image}/>}
    <View style={styles.copy}><Text style={[styles.eyebrow, { color }]}>{editorial ? 'EDITORIAL STORY' : `TASKRO · ${placement.kind === 'hero' ? 'YOUR CITY' : 'FEATURED'}`}</Text>
      <Text style={[styles.headline, { color }]}>{placement.headline}</Text>
      {placement.subtitle ? <Text style={[styles.subtitle, { color }]}>{placement.subtitle}</Text> : null}
      <RichDescription body={placement.body} color={color}/>
      {target && placement.cta_label ? <Pressable accessibilityRole="button" disabled={!interactive} onPress={()=>onNavigate?onNavigate(target):router.push(target)} style={[styles.button, { backgroundColor: color }]}><Text style={[styles.buttonText, { color: placement.background_hex }]}>{placement.cta_label}</Text></Pressable> : null}
    </View>
  </View>;
}

const styles = StyleSheet.create({
  compactCard: { flexDirection: 'row', minHeight: 148 },
  compactCopy: { flex: 1, padding: 16, gap: 7 },
  compactHeadline: { fontSize: 20, lineHeight: 25, fontWeight: '800' },
  compactSubtitle: { fontSize: 12, lineHeight: 18 },
  compactImage: { width: '30%', minHeight: 148 },
  campaignImage: { width: '100%', height: 200, backgroundColor: '#f5ead8' },
  campaignCopy: { backgroundColor: '#124c33', padding: 20, gap: 10 }, campaignEyebrow: { color: '#e9f6ec', fontSize: 9, fontWeight: '700', letterSpacing: 1 },
  campaignHeadline: { color: '#fff', fontSize: 25, lineHeight: 28, fontWeight: '700', letterSpacing: -.6 },
  campaignButton: { alignSelf: 'flex-start', backgroundColor: '#fff', paddingHorizontal: 13, paddingVertical: 11, borderRadius: 9 }, campaignButtonText: { color: '#124c33', fontSize: 11, fontWeight: '700' },
  campaignSubtitle: { color: '#e9f6ec', fontSize: 14, lineHeight: 21 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  control: { width: 40, height: 40, borderRadius: 20, backgroundColor: '#edf5ef', alignItems: 'center', justifyContent: 'center' },
  controlText: { color: '#17683f', fontSize: 28, lineHeight: 32 },
  dots: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', flexShrink: 1 },
  dotTouch: { minWidth: 26, height: 40, justifyContent: 'center', alignItems: 'center' },
  dot: { width: 6, height: 6, borderRadius: 6, backgroundColor: '#cad9ce' }, activeDot: { width: 20, backgroundColor: '#17683f' },
  bookButton: { backgroundColor: '#17683f', borderRadius: 14, padding: 18, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  bookText: { color: '#fff', fontSize: 16, fontWeight: '700' },
  card: { borderRadius: 22, overflow: 'hidden' }, image: { width: '100%', height: 180 },
  copy: { padding: 22, gap: 9 }, eyebrow: { fontSize: 10, fontWeight: '800', letterSpacing: 1.4, opacity: .78 },
  headline: { fontSize: 29, lineHeight: 34, fontWeight: '800', letterSpacing: -.5 },
  subtitle: { fontSize: 14, lineHeight: 21, opacity: .9 }, body: { lineHeight: 21, opacity: .9 },
  button: { alignSelf: 'flex-start', borderRadius: 10, paddingVertical: 11, paddingHorizontal: 17, marginTop: 4 },
  buttonText: { fontSize: 13, fontWeight: '800' },
});
