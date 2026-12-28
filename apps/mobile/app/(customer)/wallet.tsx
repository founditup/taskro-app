import { useCallback, useMemo, useState } from 'react';
import { Image, Linking, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { toQR } from 'toqr';
import { Body, Button, Card } from '../../src/features/customer/ui';
import { colors, radius } from '../../src/features/customer/theme';
import { requireSupabase } from '../../src/lib/supabase';
import { useLive, rows, userId, money, LoadState, statusLabel } from '../../src/features/customer/live';
import { customerPayments, isTaskPaid, paymentVisibility, taskUpiUri, type PaymentRecord, type PaymentSettings, type PaymentTask } from '../../src/features/customer/payment';

type Ledger = {
  id: string; bucket: string; direction: string; reason: string;
  amount_paise: number; description: string | null; created_at: string;
};

async function walletActivity() {
  const client = requireSupabase();
  const wallets = await rows<{ id: string; currency: string }>(client.from('wallets')
    .select('id,currency').eq('user_id', await userId()).eq('currency', 'INR'));
  if (!wallets.length) return { wallets, balances: [] as { bucket: string; balance_paise: number }[], ledger: [] as Ledger[] };
  const ids = wallets.map(wallet => wallet.id);
  const [balances, ledger] = await Promise.all([
    rows<{ bucket: string; balance_paise: number }>(client.from('wallet_balances').select('bucket,balance_paise').in('wallet_id', ids)),
    rows<Ledger>(client.from('wallet_ledger').select('id,bucket,direction,reason,amount_paise,description,created_at').in('wallet_id', ids).order('created_at', { ascending: false }).limit(50)),
  ]);
  return { wallets, balances, ledger };
}

function UpiQr({ uri, payee }: { uri: string; payee: string }) {
  const matrix = useMemo(() => toQR(uri), [uri]);
  const size = Math.sqrt(matrix.length);
  const cell = 240 / (size + 8);
  const bars = [];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size;) {
      if (!matrix[y * size + x]) { x++; continue; }
      const start = x;
      while (x < size && matrix[y * size + x]) x++;
      bars.push(<View key={`${y}-${start}`} style={{ position: 'absolute', left: (start + 4) * cell, top: (y + 4) * cell, width: (x - start) * cell, height: cell, backgroundColor: '#000' }}/>);
    }
  }
  return <View accessibilityLabel={`UPI QR for ${payee}`} style={styles.qr}>{bars}</View>;
}

function CompanyPaymentQr({ url }: { url: string }) {
  const [failedUrl, setFailedUrl] = useState('');
  return failedUrl === url ? <Body muted>Company QR could not be displayed. Refresh payment details to retry.</Body>
    : <Image source={{ uri: url }} accessibilityLabel="Company receiving UPI QR" resizeMode="contain" style={styles.qr} onError={() => setFailedUrl(url)}/>;
}

function PaymentCard({ task, records, settings, onOpen }: {
  task: PaymentTask; records: PaymentRecord[]; settings: PaymentSettings | null; onOpen: (url: string) => void;
}) {
  const cash = task.payment_method === 'cash';
  const awaitingPayment = task.payment_method === 'online' && task.status === 'payment_pending' && !isTaskPaid(task.id, records);
  const captured = records.find(record => record.task_id === task.id && record.kind === 'task_charge' && record.status === 'captured');
  const upiPayment = settings ? taskUpiUri(settings, task) : null;
  const amount = Number(task.customer_budget_paise);
  const hasAmount = Number.isSafeInteger(amount) && amount > 0;
  return <Card>
    <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/(customer)/track', params: { id: task.id } })}>
      <Text style={styles.rowTitle}>{task.title}</Text>
      <Text style={styles.rowSub}>{task.task_number} · {statusLabel(task.status)}</Text>
    </Pressable>
    <Text style={styles.method}>{cash ? 'Cash' : 'UPI / manual payment'}</Text>
    <Body>{paymentVisibility(task, records)}</Body>
    {captured && !cash ? <Body muted>{Number(captured.captured_paise) > 0 ? `${money(captured.captured_paise)} captured` : 'Captured payment'}{captured.captured_at ? ` · ${new Date(captured.captured_at).toLocaleString()}` : ''}</Body> : null}
    {cash && !['cancelled', 'expired', 'failed', 'refunded'].includes(task.status) ? <>
      {task.customer_budget_paise != null && <Text style={styles.paymentAmount}>{money(task.customer_budget_paise)} offer</Text>}
      <Body muted>Pay cash after the task is complete. This is your booking offer, not a confirmed final charge.</Body>
    </> : awaitingPayment && settings && hasAmount ? <>
      <Text style={styles.paymentAmount}>{money(amount)}</Text>
      <Body>{settings.instructions}</Body>
      <Body muted>Use the task amount shown above. Your booking remains pending until the admin records your receipt and confirms it.</Body>
      {settings.upiQrUrl && <CompanyPaymentQr url={settings.upiQrUrl}/>}
      {upiPayment && settings.upiVpa && <>{!settings.upiQrPath && <UpiQr uri={upiPayment} payee={settings.upiPayee || settings.upiVpa}/>}<Text style={styles.rowSub}>UPI ID: {settings.upiVpa} · {settings.upiPayee}</Text><Button label={`Pay ${money(amount)} via UPI`} variant="secondary" onPress={() => onOpen(upiPayment)}/></>}
      {settings.paymentUrl && <Button label="Open payment link" variant="secondary" onPress={() => onOpen(settings.paymentUrl!)}/>}
    </> : awaitingPayment ? <Body muted>{!hasAmount ? 'A valid task amount is not available yet. Contact support before paying.' : 'Admin payment details are not available yet. Check back here or contact support.'}</Body>
      : <Body muted>No payment action is currently requested for this task.</Body>}
  </Card>;
}

export default function Wallet() {
  const { task: requestedTask } = useLocalSearchParams<{ task?: string }>();
  const payments = useLive(useCallback(() => customerPayments(requestedTask), [requestedTask]), ['tasks', 'offline_payment_settings']);
  const wallet = useLive(useCallback(() => walletActivity(), []), ['wallets', 'wallet_ledger']);
  const [openError, setOpenError] = useState('');
  const open = async (url: string) => {
    setOpenError('');
    try { await Linking.openURL(url); }
    catch { setOpenError('Unable to open payment details on this device.'); }
  };
  return <SafeAreaView style={styles.safe}><ScrollView contentContainerStyle={styles.content}>
    <View><Text style={styles.eyebrow}>PAYMENTS</Text><Text style={styles.title}>Your task payments</Text></View>
    <Body muted>Payment details are shown per task. A wallet balance does not pay for a booking automatically.</Body>
    <LoadState {...payments} empty={!payments.data?.tasks.length ? 'No submitted tasks yet.' : undefined} onRetry={payments.refresh}/>
    {payments.data && !payments.error && <>
      {payments.data.settingsError ? <Text accessibilityRole="alert" style={styles.error}>{payments.data.settingsError}</Text> : null}
      {requestedTask && <Button label="View all task payments" variant="ghost" onPress={() => router.replace('/(customer)/wallet')}/>}
      {requestedTask && !payments.data.tasks.some(task => task.id === requestedTask) && <Body muted>This task has no payment request visible to your account.</Body>}
      <Button label="Refresh payment details" variant="secondary" onPress={payments.refresh}/>
      {openError ? <Text accessibilityRole="alert" style={styles.error}>{openError}</Text> : null}
      {payments.data.tasks.filter(task => !requestedTask || task.id === requestedTask).map(task => <PaymentCard key={task.id} task={task} records={payments.data!.records} settings={payments.data!.settings} onOpen={url => void open(url)}/>)}
    </>}
    <Text style={styles.section}>Wallet activity</Text>
    <LoadState {...wallet} onRetry={wallet.refresh}/>
    {wallet.data && !wallet.error && (wallet.data.wallets.length ? <>
      <View style={styles.balance}><Text style={styles.balanceLabel}>WALLET BALANCES · INR</Text>
        {wallet.data.balances.length ? wallet.data.balances.map((balance, index) => <View key={index}><Text style={styles.balanceValue}>{money(balance.balance_paise)}</Text><Text style={styles.balanceSub}>{statusLabel(balance.bucket)}</Text></View>) : <Text style={styles.balanceSub}>No ledger balance yet.</Text>}
      </View>
      <Card><Text style={styles.section}>Recent activity</Text>
        {wallet.data.ledger.length ? wallet.data.ledger.map(entry => <View key={entry.id} style={styles.activity}><View style={{ flex: 1 }}><Text style={styles.rowTitle}>{entry.description || statusLabel(entry.reason)}</Text><Text style={styles.rowSub}>{new Date(entry.created_at).toLocaleString()} · {entry.bucket}</Text></View><Text style={[styles.amount, entry.direction === 'credit' && { color: colors.green }]}>{entry.direction === 'credit' ? '+' : '−'} {money(entry.amount_paise)}</Text></View>) : <Body muted>No wallet transactions yet.</Body>}
      </Card>
    </> : <Body muted>No wallet has been created for this account.</Body>)}
    <Text style={styles.note}>Wallet top-ups are unavailable. A payment appears as paid only after a captured task payment is recorded.</Text>
  </ScrollView></SafeAreaView>;
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas }, content: { padding: 20, gap: 16, paddingBottom: 36 },
  eyebrow: { color: colors.green, fontSize: 11, fontWeight: '700', letterSpacing: 1.5 },
  title: { color: colors.ink, fontSize: 27, fontWeight: '700', marginTop: 7 },
  section: { color: colors.ink, fontSize: 18, fontWeight: '700' },
  method: { color: colors.green, fontSize: 12, fontWeight: '700', marginTop: 12, marginBottom: 5 },
  paymentAmount: { color: colors.ink, fontSize: 22, fontWeight: '700', marginBottom: 6 },
  qr: { width: 240, height: 240, alignSelf: 'center', marginVertical: 14, backgroundColor: '#fff' },
  error: { color: colors.danger, fontSize: 13 },
  balance: { backgroundColor: colors.green, borderRadius: radius.lg, padding: 22, gap: 8 },
  balanceLabel: { color: '#E8FFEE', fontSize: 10, fontWeight: '700', letterSpacing: 1.3 },
  balanceValue: { color: colors.white, fontSize: 44, fontWeight: '700', marginTop: 5 },
  balanceSub: { color: '#C7D8CE', fontSize: 12, marginBottom: 10 },
  rowTitle: { color: colors.ink, fontWeight: '700', fontSize: 14 },
  rowSub: { color: colors.muted, fontSize: 11, marginTop: 3 },
  activity: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12 },
  amount: { color: colors.ink, fontWeight: '700' },
  note: { color: colors.muted, fontSize: 11, lineHeight: 16, textAlign: 'center', paddingHorizontal: 15 },
});
