import { Image, Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Button } from '../../src/features/customer/ui';
import { BrandLogo } from '../../src/components/BrandLogo';
import { appRole as role, appEntry, appDemo } from '../../src/lib/appAudience';
import { colors, font, radius } from '../../src/features/customer/theme';
import { useAuth } from '../../src/lib/auth';

export default function Welcome() {
  const { session, error } = useAuth();
  return <SafeAreaView style={styles.safe}><ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
    <View style={styles.top}><BrandLogo style={styles.logo}/><Text style={styles.topTag}>COIMBATORE, TOGETHER</Text></View>
    <View style={styles.story}>
      <Image source={role === 'customer' ? require('../../assets/taskro-desktop/taskro-neighborhood.jpg') : require('../../assets/illustrations/onboarding-hero-v3.jpg')}
        style={styles.art} resizeMode="cover" accessibilityLabel={role === 'customer' ? 'A TaskHero delivering groceries to a customer in Coimbatore' : 'A TaskHero preparing for a local home service'}/>
      <View style={styles.copy}><Text style={styles.eyebrow}>{role === 'customer' ? 'FOR EVERYDAY LIFE' : 'FOR LOCAL TASKHEROES'}</Text>
        <Text style={styles.title}>{role === 'customer' ? 'A little help.\nA lot more day.' : 'Good work.\nRight around you.'}</Text>
        <Text style={styles.body}>{role === 'customer' ? 'Tell us what you need with a voice note or a few words. Book local help for errands, shopping and everyday tasks.' : 'Choose local tasks that match your skills. Send your quote, agree the details and get to work.'}</Text>
      </View>
    </View>
    {error ? <Text accessibilityRole="alert" style={styles.legal}>{error}</Text> : null}
    <View style={styles.actions}><Button label={session ? 'Continue to your account' : role === 'customer' ? 'Book a TaskHero' : 'Join as a TaskHero'} onPress={() => router.push({ pathname: appEntry, params: { mode: 'signup' } })}/>
      <Pressable onPress={() => router.push(appEntry)} accessibilityRole="button" style={styles.signIn}><Text style={styles.account}>Already have an account? <Text style={styles.accent}>Sign in</Text></Text></Pressable>
      <Button label={role === 'customer' ? 'Try Get Help demo' : 'Try TaskHero demo'} variant="secondary" onPress={() => router.push(appDemo)}/>
      <Text style={styles.legal}>Local people. Everyday possibilities.</Text>
    </View>
  </ScrollView></SafeAreaView>;
}
const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.canvas }, content: { flexGrow: 1, padding: 20, paddingBottom: 28, gap: 20 },
  top: { minHeight: 40, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  logo: { width: 108, height: 42 }, topTag: { flexShrink: 1, fontFamily: font, color: colors.muted, fontSize: 9, fontWeight: '600', letterSpacing: 1.1, textAlign: 'right' },
  story: { overflow: 'hidden', borderRadius: radius.lg, backgroundColor: '#174b38' }, art: { width: '100%', height: 236 },
  copy: { padding: 20, gap: 12 }, eyebrow: { fontFamily: font, color: colors.mint, fontSize: 10, fontWeight: '600', letterSpacing: 1.3 },
  title: { fontFamily: font, color: colors.white, fontSize: 32, lineHeight: 36, letterSpacing: -.8, fontWeight: '700' },
  body: { fontFamily: font, color: colors.mint, fontSize: 13, lineHeight: 20 },
  actions: { gap: 4, marginTop: 'auto' }, signIn: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  account: { fontFamily: font, textAlign: 'center', color: colors.muted, fontSize: 13 }, accent: { color: colors.green, fontWeight: '700' },
  legal: { fontFamily: font, color: colors.muted, fontSize: 11, textAlign: 'center', lineHeight: 16 },
});
