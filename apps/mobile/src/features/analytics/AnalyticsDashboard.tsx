import { useCallback, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Button, Card, Header, Screen } from '../hero/components/HeroUI';
import { useLive } from '../hero/components/LiveUI';
import { heroColors as c, heroFont } from '../hero/theme';
import { loadTaskAnalytics } from './data';
import { summarizeTasks, type AnalyticsPeriod, type AnalyticsRole } from './model';

const periods = [7, 30, 90] as const;
const dateLabel = (date: Date) => date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: 'Asia/Kolkata' });

function Stat({ label, value, detail, icon }: { label: string; value: string; detail: string; icon: keyof typeof Ionicons.glyphMap }) {
  return <View style={s.stat}>
    <View style={s.statHeading}><View style={s.statIcon}><Ionicons name={icon} size={17} color={c.primary} /></View><Text style={s.statLabel}>{label}</Text></View>
    <Text style={s.statValue}>{value}</Text><Text style={s.statDetail}>{detail}</Text>
  </View>;
}

export function AnalyticsDashboard({ role, onBack }: { role: AnalyticsRole; onBack?: () => void }) {
  const load = useCallback(() => loadTaskAnalytics(role), [role]);
  const state = useLive(load, {pollMs:60000,events:true});
  return <AnalyticsView role={role} state={state} onBack={onBack}/>;
}
export function AnalyticsView({role,state,onBack,onOpenTask}:{role:AnalyticsRole;onBack?:(()=>void)|undefined;onOpenTask?:((id:string)=>void)|undefined;state:{data:Awaited<ReturnType<typeof loadTaskAnalytics>>|null;loading:boolean;refreshing:boolean;error:string;reload:(quiet?:boolean)=>Promise<void>}}) {
  const [period, setPeriod] = useState<AnalyticsPeriod>(7);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const data = useMemo(() => state.data ? summarizeTasks(state.data.tasks, period, state.data.refreshedAt) : null, [state.data, period]);
  const selected = data?.buckets.find(bucket => bucket.key === selectedKey) ?? data?.buckets[data.buckets.length - 1];
  const maximum = Math.max(1, ...(data?.buckets.map(bucket => bucket.count) ?? []));
  const hero = role === 'hero';
  const outcomes = data ? [
    { label: 'Completed', count: data.completed, color: c.primary },
    { label: 'In progress', count: data.active, color: '#718530' },
    { label: 'Closed', count: data.closed, color: '#767C75' },
    { label: 'Needs attention', count: data.attention, color: '#A45A14' },
  ] : [];

  return <Screen>
    <Header title="Your insights" eyebrow={hero ? 'TaskHero workspace' : 'Your Taskro'} {...(onBack ? { onBack } : {})}
      action={<Pressable accessibilityRole="button" accessibilityLabel="Refresh analytics" accessibilityState={{ disabled: state.refreshing }} disabled={state.refreshing} onPress={() => void state.reload(true)} style={s.refresh}>{state.refreshing ? <ActivityIndicator color={c.primary} size="small" /> : <Ionicons name="refresh-outline" size={20} color={c.primary} />}</Pressable>} />
    <View style={s.intro}><Text style={s.introTitle}>{hero ? 'A little perspective on your progress.' : 'Everyday help. All in one view.'}</Text><Text style={s.copy}>{hero ? 'Track your work, spot patterns and see what’s moving.' : 'A closer look at your bookings and the services you use.'}</Text></View>
    <View style={s.periods} accessibilityRole="tablist">{periods.map(days => <Pressable key={days} accessibilityRole="tab" aria-selected={days === period} accessibilityState={{ selected: days === period }} onPress={() => { setPeriod(days); setSelectedKey(null); }} style={[s.period, days === period && s.periodSelected]}><Text style={[s.periodText, days === period && s.periodTextSelected]}>Last {days} days</Text></Pressable>)}</View>

    {state.loading && !data ? <View style={s.loading}><ActivityIndicator color={c.primary} /><Text style={s.copy}>Loading your insights…</Text></View> : null}
    {state.error ? <Card><Text accessibilityRole="alert" style={s.error}>{state.error}</Text>{data ? <Text style={s.copy}>Showing your last update. Refresh to try again.</Text> : null}<Button variant="secondary" label="Try again" onPress={() => void state.reload(!!data)} /></Card> : null}
    {data && <>
      <View style={s.summary}>
        <View style={s.summaryTop}><Text style={s.summaryLabel}>{hero ? 'Tasks assigned to you' : 'Bookings made'}</Text><View style={s.summaryBadge}><Ionicons name="calendar-outline" size={12} color="#FFFFFF" /><Text style={s.summaryBadgeText}>{period} days</Text></View></View>
        <Text style={s.summaryValue}>{data.total.toLocaleString('en-IN')}</Text>
        <View style={s.summaryBottom}><Text style={s.summaryDetail}>{data.previous === 0 ? data.total > 0 ? 'Your activity is taking shape' : 'Your next chapter starts here' : data.change === 0 ? `Same as the previous ${period} days` : `${Math.abs(data.change)} ${data.change > 0 ? 'more' : 'fewer'} than the previous ${period} days`}</Text><Text style={s.today}>{data.today} today</Text></View>
      </View>
      <View style={s.statRow}><Stat label="Completed" value={String(data.completed)} detail="Tasks taken care of" icon="checkmark-done-outline" /><Stat label="In progress" value={String(data.active)} detail={hero ? 'From this period’s work' : 'From this period’s bookings'} icon="time-outline" /></View>
      <Card>
        <View style={s.cardHeading}><Text style={s.cardTitle}>Activity overview</Text><Text style={s.tag}>{period === 7 ? 'Daily' : 'Weekly'}</Text></View>
        <Text style={s.caption}>{dateLabel(data.start)} – {dateLabel(new Date(data.end.getTime() - 1))}</Text>
        <View style={s.chart}>
          <View pointerEvents="none" style={s.grid}>{[0, 1, 2, 3].map(line => <View key={line} style={s.gridLine} />)}</View>
          {data.buckets.map((bucket, index) => {
            const active = selected?.key === bucket.key;
            const height = bucket.count ? Math.max(5, Math.round(bucket.count / maximum * 112)) : 0;
            return <Pressable key={bucket.key} accessibilityRole="button" accessibilityLabel={`${dateLabel(bucket.from)}${period === 7 ? '' : ` to ${dateLabel(new Date(bucket.to.getTime() - 1))}`}: ${bucket.count} tasks, ${bucket.completed} completed`} aria-pressed={active} accessibilityState={{ selected: active }} onPress={() => setSelectedKey(bucket.key)} style={s.column}>
              <Text style={[s.barCount, active && s.selectedText]}>{bucket.count}</Text>
              <View style={s.barSpace}><View style={[s.bar, { height, opacity: active ? 1 : 0.9 }]}><View style={{ flex: bucket.count - bucket.completed, backgroundColor: '#8C9B54' }} /><View style={{ flex: bucket.completed, backgroundColor: c.primary }} /></View></View>
              <Text numberOfLines={1} style={[s.axisLabel, active && s.selectedText]}>{data.buckets.length > 8 && index % 2 === 1 ? ' ' : bucket.label}</Text>
              <View style={[s.selectionDot, active && { backgroundColor: c.primary }]} />
            </Pressable>;
          })}
        </View>
        <View style={s.legend}><View style={s.legendItem}><View style={[s.dot, { backgroundColor: c.primary }]} /><Text style={s.legendText}>Completed</Text></View><View style={s.legendItem}><View style={[s.dot, { backgroundColor: '#8C9B54' }]} /><Text style={s.legendText}>Other tasks</Text></View></View>
        {selected ? <View style={s.chartDetail}><Text style={s.chartDetailDate}>{dateLabel(selected.from)}{period !== 7 ? ` – ${dateLabel(new Date(selected.to.getTime() - 1))}` : ''}</Text><Text style={s.chartDetailValue}>{selected.count} {selected.count === 1 ? 'task' : 'tasks'} · {selected.completed} completed</Text></View> : null}
        <Text style={s.footnote}>Grouped by booking date. Completion reflects the latest task status.</Text>
      </Card>
      <Card>
        <View style={s.cardHeading}><Text style={s.cardTitle}>How things stand</Text><Text style={s.rate}>{data.completionRate === null ? '—' : `${data.completionRate}%`}</Text></View>
        <Text style={s.caption}>Completion rate for completed or closed tasks</Text>
        <View style={s.outcomeBar}>{data.total ? outcomes.filter(item => item.count > 0).map(item => <View key={item.label} style={{ flex: item.count, backgroundColor: item.color }} />) : <View style={{ flex: 1, backgroundColor: c.line }} />}</View>
        {outcomes.map(item => <View key={item.label} style={s.outcomeRow}><View style={[s.dot, { backgroundColor: item.color }]} /><Text style={s.outcomeLabel}>{item.label}</Text><Text style={s.outcomeCount}>{item.count}</Text></View>)}
      </Card>
      <Card>
        <View style={s.cardHeading}><Text style={s.cardTitle}>{hero ? 'Your service mix' : 'Your go-to services'}</Text><Ionicons name="layers-outline" size={18} color={c.muted} /></View>
        <Text style={s.caption}>{hero ? 'The kinds of work you’ve been assigned' : 'What you’ve booked in this period'}</Text>
        {data.services.length ? data.services.map(service => <View key={service.name} style={s.service}><View style={s.serviceTop}><Text style={s.serviceName}>{service.name}</Text><Text style={s.serviceCount}>{service.count}</Text></View><View style={s.serviceTrack}><View style={[s.serviceFill, { width: `${service.count / data.total * 100}%` }]} /></View></View>) : <Text style={s.emptyCopy}>Your services will appear here with your first {hero ? 'assignment' : 'booking'}.</Text>}
      </Card>
      {data.total === 0 ? <View style={s.empty}><View style={s.emptyIcon}><Ionicons name={hero ? 'briefcase-outline' : 'sparkles-outline'} size={24} color={c.primary} /></View><Text style={s.emptyTitle}>{hero ? 'Good work starts with one task.' : 'A little help goes a long way.'}</Text><Text style={s.emptyCopy}>{hero ? 'No assigned tasks in this period. Explore nearby requests when you’re ready.' : 'No bookings in this period. Discover the everyday services around you.'}</Text><Button label={hero ? 'Explore nearby tasks' : 'Explore services'} onPress={() => router.push((hero ? '/hero/nearby' : '/(customer)/services') as Href)} /></View> : null}
      <Text style={s.updated}>Updated {state.data?.refreshedAt.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', timeZone: 'Asia/Kolkata' })} · All dates in IST</Text>
    </>}
  </Screen>;
}

const s = StyleSheet.create({
  refresh: { width: 42, height: 42, borderRadius: 14, backgroundColor: '#FFF', justifyContent: 'center', alignItems: 'center' },
  intro: { gap: 6, paddingTop: 7 },
  introTitle: { fontFamily: heroFont, color: c.ink, fontSize: 32, lineHeight: 39, fontWeight: '800', letterSpacing: -0.5 },
  copy: { fontFamily: heroFont, color: c.muted, fontSize: 13, lineHeight: 20 },
  periods: { flexDirection: 'row', borderRadius: 13, backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: '#CDD3CA', padding: 4, gap: 3 },
  period: { flex: 1, minHeight: 42, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  periodSelected: { backgroundColor: '#CBFF00', shadowColor: '#153B27', shadowOpacity: 0.06, shadowOffset: { width: 0, height: 2 }, shadowRadius: 4, elevation: 1 },
  periodText: { fontFamily: heroFont, fontSize: 12, fontWeight: '600', color: c.muted },
  periodTextSelected: { color: c.ink },
  loading: { minHeight: 220, alignItems: 'center', justifyContent: 'center', gap: 14 },
  error: { fontFamily: heroFont, fontSize: 13, lineHeight: 20, color: c.danger, marginBottom: 12 },
  summary: { backgroundColor: '#306D38', borderRadius: 28, padding: 22, gap: 10 },
  summaryTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  summaryLabel: { fontFamily: heroFont, fontSize: 13, fontWeight: '500', color: '#FFFFFF', flexShrink: 1 },
  summaryBadge: { flexDirection: 'row', alignItems: 'center', gap: 5, backgroundColor: '#24532B', borderRadius: 20, paddingHorizontal: 9, paddingVertical: 6 },
  summaryBadgeText: { fontFamily: heroFont, fontSize: 10, color: '#FFFFFF', fontWeight: '600' },
  summaryValue: { fontFamily: heroFont, fontSize: 56, lineHeight: 66, fontWeight: '800', letterSpacing: -1.8, color: '#FFF', fontVariant: ['tabular-nums'] },
  summaryBottom: { flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'space-between', paddingTop: 8, borderTopWidth: 1, borderTopColor: '#82A987' },
  summaryDetail: { fontFamily: heroFont, fontSize: 11, lineHeight: 17, color: '#FFFFFF', flex: 1 },
  today: { fontFamily: heroFont, color: '#CBFF00', fontSize: 11, fontWeight: '600' },
  statRow: { flexDirection: 'row', gap: 12 },
  stat: { flex: 1, minWidth: 0, backgroundColor: '#FFF', borderWidth: 1, borderColor: c.line, borderRadius: 24, padding: 16, gap: 5 },
  statHeading: { flexDirection: 'row', alignItems: 'center', gap: 7, flexWrap: 'wrap' },
  statIcon: { height: 28, width: 28, alignItems: 'center', justifyContent: 'center', borderRadius: 9, backgroundColor: c.primarySoft },
  statLabel: { fontFamily: heroFont, fontSize: 11, fontWeight: '600', color: c.muted },
  statValue: { fontFamily: heroFont, fontSize: 30, lineHeight: 38, fontWeight: '700', letterSpacing: -0.9, color: c.ink, fontVariant: ['tabular-nums'] },
  statDetail: { fontFamily: heroFont, fontSize: 12, lineHeight: 18, color: c.muted },
  cardHeading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  cardTitle: { fontFamily: heroFont, fontSize: 20, fontWeight: '800', color: c.ink, letterSpacing: -0.35 },
  tag: { fontFamily: heroFont, color: c.muted, fontSize: 10, fontWeight: '500', backgroundColor: '#F1F4F1', paddingHorizontal: 8, paddingVertical: 4, borderRadius: 6 },
  caption: { fontFamily: heroFont, fontSize: 11, lineHeight: 17, color: c.muted, marginTop: 6 },
  chart: { flexDirection: 'row', gap: 4, height: 178, paddingTop: 17, marginTop: 10 },
  grid: { position: 'absolute', left: 0, right: 0, top: 40, bottom: 32, justifyContent: 'space-between' },
  gridLine: { height: 1, backgroundColor: '#D8DDD5' },
  column: { flex: 1, minWidth: 0, alignItems: 'center', justifyContent: 'flex-end', gap: 5 },
  barCount: { fontFamily: heroFont, fontSize: 10, lineHeight: 14, height: 14, fontWeight: '500', color: c.muted, fontVariant: ['tabular-nums'] },
  selectedText: { color: c.primary, fontWeight: '700' },
  barSpace: { height: 112, width: '100%', alignItems: 'center', justifyContent: 'flex-end' },
  bar: { width: '68%', maxWidth: 32, borderTopLeftRadius: 5, borderTopRightRadius: 5, overflow: 'hidden' },
  axisLabel: { fontFamily: heroFont, fontSize: 11, lineHeight: 16, height: 16, width: '100%', textAlign: 'center', color: c.muted },
  selectionDot: { height: 4, width: 4, borderRadius: 2, marginBottom: 1, backgroundColor: 'transparent' },
  legend: { flexDirection: 'row', justifyContent: 'center', gap: 18, marginVertical: 13 },
  legendItem: { flexDirection: 'row', gap: 5, alignItems: 'center' },
  dot: { height: 10, width: 10, borderRadius: 5 },
  legendText: { fontFamily: heroFont, color: '#3F493F', fontSize: 12 },
  chartDetail: { backgroundColor: '#F3F7F3', borderRadius: 10, padding: 12, flexDirection: 'row', justifyContent: 'space-between', gap: 8, flexWrap: 'wrap' },
  chartDetailDate: { fontFamily: heroFont, fontSize: 11, fontWeight: '600', color: c.ink },
  chartDetailValue: { fontFamily: heroFont, fontSize: 11, color: c.primary, fontWeight: '500' },
  footnote: { fontFamily: heroFont, fontSize: 10, color: c.muted, lineHeight: 16, marginTop: 9 },
  rate: { fontFamily: heroFont, fontSize: 22, fontWeight: '700', color: c.primary, letterSpacing: -0.5 },
  outcomeBar: { height: 9, borderRadius: 5, overflow: 'hidden', flexDirection: 'row', gap: 2, marginTop: 17, marginBottom: 12 },
  outcomeRow: { flexDirection: 'row', alignItems: 'center', gap: 9, paddingVertical: 7 },
  outcomeLabel: { fontFamily: heroFont, color: c.muted, fontSize: 12, flex: 1 },
  outcomeCount: { fontFamily: heroFont, color: c.ink, fontSize: 12, fontWeight: '600', fontVariant: ['tabular-nums'] },
  service: { marginTop: 18, gap: 8 },
  serviceTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  serviceName: { fontFamily: heroFont, color: c.ink, fontSize: 12, flex: 1 },
  serviceCount: { fontFamily: heroFont, color: c.muted, fontSize: 12, fontWeight: '600' },
  serviceTrack: { height: 5, borderRadius: 3, backgroundColor: '#EDF2ED', overflow: 'hidden' },
  serviceFill: { height: '100%', backgroundColor: '#306D38', borderRadius: 3 },
  empty: { borderWidth: 1, borderColor: '#CDD3CA', borderRadius: 28, padding: 22, gap: 12, backgroundColor: '#FFFFFF' },
  emptyIcon: { height: 44, width: 44, borderRadius: 14, backgroundColor: '#CBFF00', alignItems: 'center', justifyContent: 'center' },
  emptyTitle: { fontFamily: heroFont, color: c.ink, fontSize: 26, fontWeight: '800', lineHeight: 33, letterSpacing: -0.3 },
  emptyCopy: { fontFamily: heroFont, color: c.muted, fontSize: 14, lineHeight: 22, marginVertical: 9 },
  updated: { fontFamily: heroFont, fontSize: 10, color: c.muted, textAlign: 'center', marginVertical: 8 },
});
