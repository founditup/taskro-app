import type { ComponentProps } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Body, Field } from './ui';
import { colors, font, radius } from './theme';

import type { HelperRequirements } from './helperRequirements';
export type HelperBookingRequirements = HelperRequirements;
type Icon = ComponentProps<typeof Ionicons>['name'];
function Choice({ label, detail, icon, selected, disabled, onPress }: {
    label: string; detail?: string; icon?: Icon; selected: boolean; disabled?: boolean; onPress: () => void;
}) {
    return <Pressable accessibilityRole="radio" accessibilityState={{ checked: selected, disabled }} disabled={disabled} onPress={onPress}
        style={[styles.choice, selected && styles.selected, disabled && styles.disabled]}>
        {icon && <Ionicons name={icon} size={23} color={selected ? colors.green : colors.muted} />}
        <Text style={[styles.choiceLabel, selected && styles.selectedLabel]}>{label}</Text>
        {detail && <Text style={styles.detail}>{detail}</Text>}
        {selected && <Ionicons name="checkmark-circle" size={18} color={colors.green} />}
    </Pressable>;
}
export function HelperBookingOptions({ value, onChange, disabled, durationText, onDurationTextChange }: {
    value: HelperBookingRequirements; onChange: (value: HelperBookingRequirements) => void; disabled: boolean;
    durationText: string; onDurationTextChange: (value: string) => void;
}) {
    const presets = value.durationUnit === 'hours' ? [1, 2, 4, 8] : [1, 2, 3, 7];
    return <View style={styles.section}>
        <Text style={styles.heading}>Choose your helping hand</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel="Helper type" style={styles.row}>
            <Choice label="Regular helper" detail="Everyday errands & assistance" icon="person-outline" selected={value.helperType === 'regular'} disabled={disabled} onPress={() => onChange({ ...value, helperType: 'regular' })} />
            <Choice label="Heavy helper" detail="Lifting & physically demanding work" icon="barbell-outline" selected={value.helperType === 'heavy'} disabled={disabled} onPress={() => onChange({ ...value, helperType: 'heavy' })} />
        </View>
        <Text style={styles.label}>Does your helper need a vehicle?</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel="Vehicle requirement" style={styles.row}>
            {([{ value: 'none', label: 'No vehicle', icon: 'walk-outline' }, { value: '2w', label: '2 wheeler', icon: 'bicycle-outline' }, { value: '3w', label: '3 wheeler', icon: 'car-sport-outline' }, { value: '4w', label: '4 wheeler', icon: 'car-outline' }] as const).map(option => <Choice key={option.value} label={option.label} icon={option.icon} selected={value.vehicle === option.value} disabled={disabled} onPress={() => onChange({ ...value, vehicle: option.value })} />)}
        </View>
        <Text style={styles.label}>How long do you need help?</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel="Duration unit" style={styles.row}>
            {(['hours', 'days'] as const).map(unit => <Choice key={unit} label={unit === 'hours' ? 'Hours' : 'Days'} selected={value.durationUnit === unit} disabled={disabled} onPress={() => onChange({ ...value, durationUnit: unit })} />)}
        </View>
        <View accessibilityRole="radiogroup" accessibilityLabel="Duration presets" style={styles.row}>
            {presets.map(count => <Choice key={count} label={`${count} ${value.durationUnit === 'hours' ? count === 1 ? 'hour' : 'hours' : count === 1 ? 'day' : 'days'}`} selected={durationText === String(count)} disabled={disabled} onPress={() => onDurationTextChange(String(count))} />)}
        </View>
        <Field label={`Custom duration (${value.durationUnit})`} value={durationText} onChangeText={onDurationTextChange} keyboardType="number-pad" editable={!disabled} maxLength={3} placeholder="Enter duration" hint="Enter a whole number greater than zero." />
        <Body muted>This describes your request. TaskHeroes confirm availability and quote for the work.</Body>
    </View>;
}

export function HelperLocationMode({ multiple, required, disabled, onChange }: { multiple: boolean; required: boolean; disabled: boolean; onChange: (multiple: boolean) => void }) {
    return <View style={styles.section}><Text style={styles.heading}>Where do you need help?</Text>
        <View accessibilityRole="radiogroup" accessibilityLabel="Number of locations" style={styles.row}>
            <Choice label="Single location" icon="location-outline" selected={!multiple} disabled={disabled || required} onPress={() => onChange(false)} />
            <Choice label="Multiple locations" icon="navigate-outline" selected={multiple} disabled={disabled} onPress={() => onChange(true)} />
        </View>{required && <Body muted>Pickup and shopping tasks need both a pickup and delivery location.</Body>}
    </View>;
}
const styles = StyleSheet.create({
    section: { gap: 16, paddingVertical: 8 }, heading: { fontFamily: font, fontSize: 25, lineHeight: 32, fontWeight: '800', color: colors.ink }, label: { fontFamily: font, fontSize: 16, fontWeight: '700', color: colors.ink, marginTop: 8 },
    row: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 }, choice: { flexGrow: 1, flexBasis: 100, minHeight: 76, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.surface, borderRadius: radius.md, padding: 16, gap: 7, alignItems: 'center', justifyContent: 'center' },
    selected: { borderColor: colors.green, backgroundColor: colors.lime }, choiceLabel: { fontFamily: font, color: colors.ink, fontSize: 13, fontWeight: '700', textAlign: 'center' }, selectedLabel: { color: colors.ink }, detail: { fontFamily: font, color: colors.muted, fontSize: 12, textAlign: 'center', lineHeight: 17 }, disabled: { opacity: 0.55 },
});
