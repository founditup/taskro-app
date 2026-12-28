import type { ReactNode } from 'react';
import { publicAccountEmail } from '../../src/lib/email';
import { Pressable, SafeAreaView, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Avatar } from '../../src/features/profile/Avatar';
import { ProfilePhotoEditor } from '../../src/features/profile/ProfilePhotoEditor';
import { Ionicons } from '@expo/vector-icons';
import { colors, font, radius } from '../../src/features/customer/theme';
import { authError, fetchProfile, useAuth, type Profile as AccountProfile } from '../../src/lib/auth';

const groups = [
  [{icon:'stats-chart-outline',title:'Your insights',detail:'Booking activity and favourite services',href:'/(customer)/analytics'},{ icon:'location-outline',title:'Saved addresses',detail:'Home, work and task locations',section:'addresses' },{icon:'person-outline',title:'Personal details',detail:'Name, phone and email address',href:'/onboarding/complete-profile'},{icon:'wallet-outline',title:'Task payments',detail:'Cash and online task payments',href:'/(customer)/wallet'}],
  [{icon:'key-outline',title:'Google & phone sign-in',detail:'Connect a verified sign-in method',href:'/identity'},{icon:'shield-checkmark-outline',title:'Safety centre',detail:'Privacy and emergency contacts',section:'safety'},{icon:'document-text-outline',title:'Terms & privacy',detail:'TaskClient agreement and data policy',section:'terms'},{icon:'help-circle-outline',title:'Help & support',detail:'FAQs, tickets and task help',href:'/(customer)/support'},{icon:'settings-outline',title:'Preferences',detail:'Tamil, English and notifications',section:'preferences'}]
] as const;

export default function Profile(){
  const { session, signOut, profile: authenticatedProfile } = useAuth();
  const owner = session?.user.id;
  const [profile, setProfile] = useState<AccountProfile | null>(authenticatedProfile);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  useFocusEffect(useCallback(() => {
    let alive = true;
    const attempt = retry + 1;
    setError('');
    if (owner) void fetchProfile(owner).then(data => { if (alive) setProfile(data); }).catch(cause => { if (alive) setError(`${attempt > 1 ? 'Retry failed. ' : ''}${authError(cause)}`); });
    return () => { alive = false; };
  }, [owner, retry]));
  async function logout() {
    if (busy) return;
    setBusy(true); setError('');
    try { await signOut(); } catch (cause) { setError(authError(cause)); } finally { setBusy(false); }
  }
  return <CustomerProfileView profile={profile} email={publicAccountEmail(session?.user.email) ?? profile?.phone ?? undefined} error={error} busy={busy} onLogout={()=>void logout()} onRetry={()=>setRetry(value=>value+1)} navigate={href=>router.push(href as Parameters<typeof router.push>[0])}
    photoEditor={profile?<ProfilePhotoEditor owner={profile.id} name={profile.full_name} path={profile.avatar_path} onSaved={path=>setProfile(current=>current?{...current,avatar_path:path}:null)}/>:null}/>;
}
export function CustomerProfileView({profile,email,error='',busy=false,onLogout,onRetry,navigate,photoEditor}:{profile:AccountProfile|null;email?:string|undefined;error?:string;busy?:boolean;onLogout:()=>void;onRetry:()=>void;navigate:(href:string|{pathname:string;params:Record<string,string>})=>void;photoEditor?:ReactNode}) {
  return <SafeAreaView style={s.safe}><ScrollView contentContainerStyle={s.content} showsVerticalScrollIndicator={false}>
  <View style={s.header}><View><Text style={s.eyebrow}>ACCOUNT</Text><Text style={s.title}>Your profile</Text></View><Pressable accessibilityLabel="Preferences" accessibilityRole="button" onPress={() => navigate('/account?section=preferences')} style={s.settings}><Ionicons name="settings-outline" size={20} color={colors.white}/></Pressable></View>
  {photoEditor}<View style={s.profileCard}><View style={s.personRow}><Avatar name={profile?.full_name || "Your profile"} path={profile?.avatar_path} size={58}/><View style={s.identity}><Text numberOfLines={1} style={s.name}>{profile?.full_name || (error ? 'Profile unavailable' : 'Loading your profile…')}</Text><Text numberOfLines={1} style={s.phone}>{email || 'Email unavailable'}</Text>{profile ? <View style={s.verified}><Ionicons name="person-outline" size={12} color={colors.green}/><Text style={s.verifiedText}>Customer · {profile.status}</Text></View> : null}</View></View></View>
  {error ? <View><Text accessibilityRole="alert" style={s.signOutText}>{error}</Text><Pressable onPress={onRetry}><Text style={s.editText}>Retry profile</Text></Pressable></View> : null}
  <Text style={s.sectionTitle}>Your Taskro</Text>
  {groups.map((group,i)=><View key={i} style={s.menuCard}>{group.map((item,j)=><Pressable accessibilityRole="button" key={item.title} onPress={()=>'href' in item&&item.href?navigate(item.href):'section' in item&&item.section?navigate({pathname:'/account',params:{section:item.section}}):undefined} style={[s.menu,j>0&&s.menuBorder]}><View style={s.menuIcon}><Ionicons name={item.icon} size={20} color={colors.green}/></View><View style={s.menuCopy}><Text numberOfLines={1} style={s.menuTitle}>{item.title}</Text><Text numberOfLines={1} style={s.menuDetail}>{item.detail}</Text></View><Ionicons name="chevron-forward" size={17} color="#98A2B3"/></Pressable>)}</View>)}
  <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy }} disabled={busy} onPress={onLogout} style={s.signOut}><Ionicons name="log-out-outline" size={18} color={colors.danger}/><Text style={s.signOutText}>{busy ? 'Signing out…' : 'Sign out'}</Text></Pressable><Text style={s.version}>Taskro v1.0.0 · Made in India</Text>
 </ScrollView></SafeAreaView>}
const s=StyleSheet.create({safe:{flex:1,backgroundColor:colors.canvas},content:{padding:20,gap:20,paddingBottom:36},header:{flexDirection:'row',alignItems:'center',justifyContent:'space-between',backgroundColor:colors.green,marginHorizontal:-20,marginTop:-20,paddingHorizontal:20,paddingTop:32,paddingBottom:30,borderBottomLeftRadius:28,borderBottomRightRadius:28},eyebrow:{fontFamily:font,color:colors.lime,fontSize:11,fontWeight:'700',letterSpacing:0},title:{fontFamily:font,color:colors.white,fontSize:36,lineHeight:44,fontWeight:'800',letterSpacing:-1,marginTop:6},settings:{width:42,height:42,borderRadius:13,backgroundColor:colors.green,borderWidth:1,borderColor:'#65916A',alignItems:'center',justifyContent:'center'},profileCard:{backgroundColor:colors.surface,borderRadius:radius.lg,borderWidth:1,borderColor:colors.line,padding:22},personRow:{flexDirection:'row',alignItems:'center',gap:12},avatar:{flexShrink:0,width:58,height:58,borderRadius:18,backgroundColor:colors.black,alignItems:'center',justifyContent:'center'},avatarText:{fontFamily:font,color:colors.lime,fontSize:18,fontWeight: "700"},badge:{position:'absolute',right:-3,bottom:-3,width:20,height:20,borderRadius:10,backgroundColor:'#12B76A',borderWidth:2,borderColor:'#fff',alignItems:'center',justifyContent:'center'},identity:{flex:1,minWidth:0},name:{fontFamily:font,color:colors.ink,fontSize:18,fontWeight: "700"},phone:{fontFamily:font,color:colors.muted,fontSize:12,marginTop:2},verified:{alignSelf:'flex-start',flexDirection:'row',alignItems:'center',gap:4,backgroundColor:colors.mint,borderRadius:99,paddingHorizontal:8,paddingVertical:4,marginTop:7},verifiedText:{fontFamily:font,color:colors.ink,fontSize:12,fontWeight:'700'},edit:{flexShrink:0,flexDirection:'row',alignItems:'center',gap:4,paddingHorizontal:10,paddingVertical:8,borderRadius:10,backgroundColor:colors.mint},editText:{fontFamily:font,color:colors.ink,fontSize:11,fontWeight: "700"},stats:{flexDirection:'row',marginTop:18,paddingTop:16,borderTopWidth:1,borderTopColor:colors.line},stat:{flex:1,alignItems:'center'},statBorder:{borderRightWidth:1,borderRightColor:colors.line},statValue:{fontFamily:font,color:colors.ink,fontWeight: "700",fontSize:19},statLabel:{fontFamily:font,color:colors.muted,fontSize:12,marginTop:2},sectionTitle:{fontFamily:font,color:colors.ink,fontSize:24,fontWeight: "800",marginTop:6},menuCard:{backgroundColor:colors.surface,borderRadius:radius.md,borderWidth:1,borderColor:colors.line,paddingHorizontal:15},menu:{flexDirection:'row',alignItems:'center',minHeight:80,gap:12},menuBorder:{borderTopWidth:1,borderTopColor:colors.line},menuIcon:{flexShrink:0,width:38,height:38,borderRadius:12,backgroundColor:colors.mint,alignItems:'center',justifyContent:'center'},menuCopy:{flex:1,minWidth:0},menuTitle:{fontFamily:font,color:colors.ink,fontSize:15,fontWeight: "700"},menuDetail:{fontFamily:font,color:colors.muted,fontSize:12,marginTop:3},signOut:{minHeight:56,flexDirection:'row',gap:8,alignItems:'center',justifyContent:'center',backgroundColor:'#FEF3F2',borderRadius:radius.md,borderWidth:1,borderColor:'#F8C7C1'},signOutText:{fontFamily:font,color:colors.danger,fontSize:15,fontWeight: "700"},version:{fontFamily:font,color:colors.muted,textAlign:'center',fontSize:12}});
