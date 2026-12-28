import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NearbyTask } from '../types';
import { heroColors as c, heroSpace as s } from '../theme';
import { Button, Card, Pill, money } from './HeroUI';

export function TaskCard({ task, onView, onAccept }: { task: NearbyTask; onView?: ((id: string) => void) | undefined; onAccept?: ((id: string) => void) | undefined }) {
  return <Card style={task.featured && styles.featured}>
    <Pressable onPress={() => onView?.(task.id)}>
      <View style={styles.top}><Pill label={task.category} tone={task.featured ? 'green' : 'neutral'} /><Text style={styles.time}>{task.postedMinutesAgo}m ago</Text></View>
      <Text style={styles.title}>{task.title}</Text>
      <View style={styles.route}><View style={styles.rail}><View style={styles.origin} /><View style={styles.line} /><View style={styles.destination} /></View><View style={styles.routeCopy}><Text style={styles.routeLabel}>PICKUP · {task.pickupDistanceKm.toFixed(1)} KM AWAY</Text><Text style={styles.place}>{task.pickup}</Text><Text style={styles.routeLabel}>DROP-OFF</Text><Text style={styles.place}>{task.dropoff}</Text></View></View>
      <View style={styles.tags}>{task.tags.map(tag => <Pill key={tag} label={tag} tone="amber" />)}</View>
      <View style={styles.summary}><View><Text style={styles.earn}>{money(task.earnings)}</Text><Text style={styles.caption}>Your earnings</Text></View><View><Text style={styles.summaryValue}>{task.durationMin} min</Text><Text style={styles.caption}>{task.totalDistanceKm.toFixed(1)} km total</Text></View></View>
    </Pressable>
    <View style={styles.actions}><View style={styles.action}><Button compact variant="secondary" label="View details" onPress={() => onView?.(task.id)} /></View><View style={styles.action}><Button compact label="Accept" onPress={() => onAccept?.(task.id)} /></View></View>
  </Card>;
}
const styles = StyleSheet.create({
  featured: { borderColor: '#B9D7C4', borderWidth: 1.5 }, top: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }, time: { color: c.faint, fontSize: 12 }, title: { marginTop: s.md, color: c.ink, fontWeight: "700", fontSize: 19 }, route: { flexDirection: 'row', marginTop: s.lg }, rail: { width: 18, alignItems: 'center', paddingVertical: 3 }, origin: { width: 9, height: 9, borderRadius: 5, borderWidth: 2, borderColor: c.primary }, line: { width: 1, height: 34, backgroundColor: c.line }, destination: { width: 9, height: 9, backgroundColor: c.primary, borderRadius: 2 }, routeCopy: { flex: 1, gap: 3 }, routeLabel: { color: c.faint, fontSize: 10, fontWeight: "700", letterSpacing: .7 }, place: { color: c.ink, fontSize: 14, fontWeight: '600', marginBottom: 9 }, tags: { flexDirection: 'row', gap: s.sm, marginTop: s.md }, summary: { borderTopWidth: 1, borderTopColor: c.line, marginTop: s.lg, paddingTop: s.md, flexDirection: 'row', justifyContent: 'space-between' }, earn: { fontSize: 24, fontWeight: "700", color: c.primary }, summaryValue: { fontSize: 16, fontWeight: "700", color: c.ink, textAlign: 'right' }, caption: { fontSize: 11, color: c.muted, marginTop: 2 }, actions: { flexDirection: 'row', gap: s.sm, marginTop: s.lg }, action: { flex: 1 },
});
