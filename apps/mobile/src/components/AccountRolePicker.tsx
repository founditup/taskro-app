import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radius } from '../features/customer/theme';

export function AccountRolePicker({ value, onChange, disabled = false }: {
  value: 'customer' | 'hero'; onChange: (role: 'customer' | 'hero') => void; disabled?: boolean;
}) {
  return <View style={s.options} accessibilityRole="radiogroup" accessibilityLabel="How would you like to use Taskro?">
    {(['customer', 'hero'] as const).map(role => {
      const selected = value === role;
      return <Pressable key={role} accessibilityRole="radio" aria-checked={selected} accessibilityState={{ checked: selected, disabled }}
        accessibilityLabel={role === 'customer' ? 'Get help' : 'Earn with Taskro'} disabled={disabled} onPress={() => onChange(role)}
        style={({ pressed }) => [s.option, selected && s.selected, pressed && s.pressed, disabled && s.disabled]}>
        <View style={s.top}><Ionicons name={role === 'customer' ? 'home-outline' : 'briefcase-outline'} size={21} color={selected ? colors.green : colors.ink}/>
          <View style={[s.radio, selected && s.radioSelected]}>{selected && <View style={s.dot}/>}</View></View>
        <Text style={s.label}>{role === 'customer' ? 'Get help' : 'Earn with Taskro'}</Text>
        <Text style={s.detail}>{role === 'customer' ? 'Help around your city' : 'Work on your terms'}</Text>
      </Pressable>;
    })}
  </View>;
}
const s = StyleSheet.create({
  options: { flexDirection: 'row', gap: 12 },
  option: { flex: 1, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, borderRadius: radius.lg, padding: 14, gap: 8, minHeight: 114 },
  selected: { borderColor: colors.green, backgroundColor: colors.mint },
  pressed: { opacity: .8 }, disabled: { opacity: .5 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  radio: { width: 18, height: 18, borderRadius: radius.pill, borderWidth: 1, borderColor: colors.muted, alignItems: 'center', justifyContent: 'center' },
  radioSelected: { borderColor: colors.green }, dot: { width: 10, height: 10, borderRadius: radius.pill, backgroundColor: colors.green },
  label: { fontFamily: font, fontSize: 14, lineHeight: 19, fontWeight: '700', color: colors.ink },
  detail: { fontFamily: font, fontSize: 11, lineHeight: 16, color: colors.muted },
});
