import { createElement, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button, Field } from './ui';
import { colors, font } from './theme';
import { istInputValue, scheduledIST } from './bookingSchedule';

const numericDate = /^\d{4}-\d{2}-\d{2}$/;
const clockTime = /^\d{2}:\d{2}$/;

export function BookingSchedulePopup({ value, onSave, onClose }: {
  value: string; onSave: (value: string) => void; onClose: () => void;
}) {
  const [openedAt] = useState(() => Date.now());
  const initial = value || istInputValue(openedAt + 3600000);
  const [date, setDate] = useState(initial.slice(0, 10));
  const [time, setTime] = useState(initial.slice(11, 16));
  const [error, setError] = useState('');
  const today = istInputValue(openedAt).slice(0, 10);
  const tomorrow = istInputValue(openedAt + 86400000).slice(0, 10);
  const updateDate = (next: string) => { setDate(next); setError(''); };
  const updateTime = (next: string) => { setTime(next); setError(''); };

  function confirm() {
    try {
      if (!numericDate.test(date) || !clockTime.test(time)) throw new Error('Enter the date and time for this booking.');
      const selected = date + 'T' + time;
      scheduledIST(selected);
      onSave(selected);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Choose a future date and time.');
    }
  }

  return <Modal visible transparent animationType="fade" onRequestClose={onClose}>
    <View style={s.overlay}><View style={s.sheet} accessibilityViewIsModal>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.content}>
        <Text accessibilityRole="header" style={s.title}>Schedule your task</Text>
        <Text style={s.muted}>Choose a start time in India (IST).</Text>
        <View style={s.days}>{[['Today', today], ['Tomorrow', tomorrow]].map(([label, day]) =>
          <Pressable key={label} accessibilityRole="button" accessibilityState={{selected:date===day}}
            onPress={() => updateDate(day!)} style={[s.choice, date===day && s.selected]}>
            <Text style={s.choiceText}>{label}</Text>
          </Pressable>)}</View>
        {Platform.OS === 'web' ? <>
          <Text style={s.label}>Date</Text>
          {createElement('input', {type:'date','aria-label':'Booking date',value:date,min:today,onChange:(event:{target:{value:string}})=>updateDate(event.target.value),style:webInput})}
          <Text style={s.label}>Time (IST)</Text>
          {createElement('input', {type:'time','aria-label':'Booking time in IST',value:time,onChange:(event:{target:{value:string}})=>updateTime(event.target.value),style:webInput})}
        </> : <>
          <Field label="Date" accessibilityLabel="Booking date" placeholder="YYYY-MM-DD" maxLength={10} value={date} onChangeText={updateDate}/>
          <Field label="Time (IST)" accessibilityLabel="Booking time in IST" placeholder="HH:MM" maxLength={5} value={time} onChangeText={updateTime}/>
        </>}
        {!!error && <Text accessibilityRole="alert" style={s.error}>{error}</Text>}
        <Button label="Use this time" onPress={confirm}/>
        <Button label="Cancel" variant="ghost" onPress={onClose}/>
      </ScrollView>
    </View></View>
  </Modal>;
}
const webInput={font:'inherit',fontSize:16,width:'100%',boxSizing:'border-box',padding:12,color:'#17271A',background:'white',border:'1px solid #CCD7CC',borderRadius:10};
const s=StyleSheet.create({
  overlay:{flex:1,backgroundColor:'#12241780',alignItems:'center',justifyContent:'center',padding:20},
  sheet:{backgroundColor:colors.surface,width:'100%',maxWidth:395,maxHeight:'90%',borderRadius:20},
  content:{padding:20,gap:10},title:{fontFamily:font,fontSize:22,fontWeight:'700',color:colors.ink},
  muted:{fontFamily:font,fontSize:14,color:colors.muted},label:{fontFamily:font,fontWeight:'600',color:colors.ink},
  days:{flexDirection:'row',gap:8,marginVertical:4},choice:{justifyContent:'center',minHeight:42,paddingHorizontal:16,borderWidth:1,borderRadius:12,borderColor:colors.line},
  selected:{borderColor:colors.green,backgroundColor:colors.mint},choiceText:{color:colors.green,fontFamily:font,fontWeight:'600'},error:{color:colors.danger},
});
