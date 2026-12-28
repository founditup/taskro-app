import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { BookingSchedulePopup } from './BookingSchedulePopup';
import { scheduleLabel } from './bookingSchedule';
import { colors, font, radius } from './theme';
import { Header, Screen } from './ui';

type Props = {
  scheduled: string;
  serviceName?: string | undefined;
  onBack?: (() => void) | undefined;
  onNow: () => void;
  onSchedule: (value: string) => void;
};

export function BookingTiming({ scheduled, serviceName, onBack, onNow, onSchedule }: Props) {
  const [calendarOpen, setCalendarOpen] = useState(false);
  return <Screen>
    <Header title="Book a task" subtitle={serviceName || 'Choose when you need help'} onBack={onBack}/>
    <View style={s.choices}>
      <Text accessibilityRole="header" style={s.question}>When do you need help?</Text>
      <Pressable accessibilityRole="button" accessibilityLabel="Book now" onPress={onNow}
        style={({ pressed }) => [s.row, s.now, pressed && s.pressed]}>
        <Ionicons name="flash-outline" size={23} color={colors.ink}/>
        <Text style={s.label}>Book now</Text>
        <Ionicons name="arrow-forward" size={20} color={colors.ink}/>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Schedule" onPress={() => setCalendarOpen(true)}
        style={({ pressed }) => [s.row, s.later, pressed && s.pressed]}>
        <Ionicons name="calendar-outline" size={23} color={colors.green}/>
        <View style={s.text}>
          <Text style={s.label}>Schedule</Text>
          <Text style={s.caption}>{scheduled ? scheduleLabel(scheduled) : 'Choose a date and time'}</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={colors.green}/>
      </Pressable>
    </View>
    {calendarOpen && <BookingSchedulePopup value={scheduled} onClose={() => setCalendarOpen(false)}
      onSave={value => { setCalendarOpen(false); onSchedule(value); }}/>}
  </Screen>;
}

const s = StyleSheet.create({
  choices: { alignSelf: 'center', width: '100%', maxWidth: 560, gap: 10 },
  question: { marginVertical: 8, fontFamily: 'Manrope-Bold', fontSize: 24, color: colors.ink },
  row: { minHeight: 58, paddingVertical: 14, paddingHorizontal: 16, flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: radius.md },
  now: { backgroundColor: colors.lime },
  later: { backgroundColor: colors.surface, borderColor: colors.line, borderWidth: 1 },
  pressed: { opacity: 0.76 },
  text: { flex: 1, gap: 2 },
  label: { flexGrow: 1, flexShrink: 1, fontFamily: 'Manrope-Bold', fontSize: 17, color: colors.ink },
  caption: { fontFamily: font, fontSize: 13, color: colors.green },
});
