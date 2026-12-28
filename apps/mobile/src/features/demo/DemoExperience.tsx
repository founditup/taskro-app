import { useState, type ComponentProps } from 'react';
import { Linking, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { router, type Href } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { CustomerHomeView, type HomeNavigate } from '../../../app/(customer)/home';
import { CustomerTasksView } from '../../../app/(customer)/tasks';
import { CustomerProfileView } from '../../../app/(customer)/profile';
import { ReviewTaskView } from '../../../app/(customer)/review';
import { CreateTaskView } from '../../../app/(customer)/create';
import { ServicesView } from '../../../app/(customer)/services';
import { HeroSettingsView } from '../../../app/hero/settings';
import { HeroProfileView } from '../hero/screens/LiveAccount';
import { ProfilePhotoView } from '../profile/ProfilePhotoEditor';
import { HeroHomeView, TaskSummary } from '../hero/screens/LiveTasks';
import { BottomNav } from '../customer/BottomNav';
import { HeroBottomNav } from '../hero/HeroBottomNav';
import { AnalyticsView } from '../analytics/AnalyticsDashboard';
import { InboxView } from '../chat/InboxScreen';
import { TaskChatView } from '../chat/TaskChatScreen';
import { Button, Card, Header, Screen, SectionTitle } from '../hero/components/HeroUI';
import { Notice } from '../hero/components/LiveUI';
import { useHomeContent } from '../content/HomeContent';
import { colors } from '../customer/theme';
import { MapplsMap, LocationField, type MapPoint } from '../maps';
import { customerTask, heroTask, demoCategories, loaded } from './presentationData';
import { demoSession } from './bridge';
import { useDemo } from './useDemo';
import { demoMessageAction, heroVisible, type Role } from './model';
import { draftMedia, pickTaskMedia, restoreTaskMedia } from '../customer/taskMedia';
import type { ChatAttachment } from '../chat/attachments';

type Page='home'|'hero-profile'|'tasks'|'nearby'|'profile'|'analytics'|'inbox'|'chat'|'create'|'review'|'services'|'detail'|'addresses'|'notice';
/** The demo supplies local data/actions to the production views. It has no alternate screen design. */
export function DemoExperience({role}:{role:Role}) {
 const {state,ready,error,dispatch,dispatchConfirmed}=useDemo(),hero=role==='hero';
 const [page,setPage]=useState<Page>('home'),[selected,setSelected]=useState('sample-parcel'),[category,setCategory]=useState('custom'),[notice,setNotice]=useState(''),[draft,setDraft]=useState(''),[attachment,setAttachment]=useState<ChatAttachment|null>(null),[recording,setRecording]=useState(false),[photo,setPhoto]=useState<string|null>(null),[point,setPoint]=useState<MapPoint|undefined>({id:'demo-place',label:'RS Puram, Coimbatore',latitude:11.0168,longitude:76.9558});
 const [completionCode,setCompletionCode]=useState('');
 const pendingDraft=state.reviewDraft;
 const [pricingMessage,setPricingMessage]=useState('');
 const content=useHomeContent(role);
 const [mediaBusy,setMediaBusy]=useState(false);
 const editReviewMedia=async (id:string,replace:boolean)=>{
   if(!pendingDraft || mediaBusy)return;
   const previous=draftMedia(pendingDraft).find(item=>item.id===id);
   if(!previous)return;
   setMediaBusy(true);
   try {
     const replacement=replace ? await pickTaskMedia() : null;
     if(replace && !replacement)return;
     if(previous.purpose && replacement && replacement.kind!=='audio')throw Error('Choose audio for this recording.');
     const next={...pendingDraft};
     if(previous.purpose){
       next.recordings=(next.recordings??[]).filter(item=>item.id!==id);
       if(replacement)next.recordings.push({...replacement,purpose:previous.purpose,name:previous.name});
     }else if(replacement)next.media=replacement;
     else delete next.media;
     dispatch({type:'saveReview',draft:next});
     setNotice('');
   }catch(cause){setNotice(cause instanceof Error?cause.message:'Unable to change attachment.');}
   finally{setMediaBusy(false);}
 };
 const resumeReview=async ()=>{
   if(!pendingDraft)return;
   try {
     if(draftMedia(pendingDraft).length)await restoreTaskMedia(pendingDraft);
     setPage('review');
   }catch{setPage('review');setNotice('Re-select any unavailable attachments before submitting.');}
 };
 const back=()=>{setPage('home');setNotice('');};
 const tasks=state.tasks.map(customerTask),heroTasks=state.tasks.filter(t=>!hero||heroVisible(t,state.online,state.workBase)).map(heroTask);
 const chosen=state.tasks.find(t=>t.id===selected&&(!hero||heroVisible(t,state.online,state.workBase)));
 const pricing=chosen?.pricing;
 const latest=pricing?.entries.at(-1);
 const lastOffer=pricing?.entries.filter(entry=>entry.kind==='offer').at(-1);
 const awaitingAdminAnswer=pricing?.status==='pending' && latest?.kind==='question' && lastOffer;
 const priceReview=!hero && chosen?.approval==='pending' ? <Card><SectionTitle title="Awaiting admin approval"/><Text style={s.copy}>Your request is saved. Approve it in the linked admin demo, then open the linked TaskHero demo to see the same request.</Text><Button label="Open admin approval" onPress={()=>void Linking.openURL(`https://taskro-admin.vercel.app/demo?session=${demoSession(window.location.search)}`)}/></Card> : !hero && chosen?.approval==='approved' ? <Card><SectionTitle title="Approved by admin"/><Text style={s.copy}>Your task is available to TaskHeroes. Pay cash after completion.</Text></Card> : !hero && chosen && pricing ? <Card>
   <SectionTitle title="Sample admin pricing"/>
   {chosen.timing==='scheduled' && chosen.scheduledFor && <Text style={s.copy}>Scheduled for {new Date(chosen.scheduledFor).toLocaleString('en-IN',{timeZone:'Asia/Kolkata'})} IST</Text>}
   <Text style={s.copy}>{{collecting:'Preparing request',pending:'Request submitted · awaiting sample admin review',question:'Sample admin has a question',offered:'Sample price ready for review',accepted:'Price accepted',rejected:'Submitted request · price rejected'}[pricing.status]}</Text>
   <Text style={s.copy}>{pricing.status==='accepted'?'Accepted price':'Your budget'} · {chosen.budget===null?'Unspecified':`₹${chosen.budget}`}</Text>
   {pricing.status==='offered' && <Text style={s.copy}>{chosen.paymentMethod==='online'?'Accept to continue to payment. Dispatch follows payment confirmation.':'Accept to request a nearby TaskHero. Pay cash after the task.'}</Text>}
   {pricing.entries.map(entry=><Text key={entry.id} style={s.copy}>{entry.kind === 'offer' ? `Sample admin price · ₹${entry.amountPaise! / 100}` : {question:'Question',answer:'Answer',accept:'Price accepted',reject:'Price rejected'}[entry.kind]}{entry.message ? ` · ${entry.message}` : ''}</Text>)}
   {(pricing.status==='pending'||pricing.status==='rejected') && <>
     {awaitingAdminAnswer ? <Button label="Preview sample admin answer" onPress={()=>dispatch({type:'adminPrice',id:chosen.id,version:pricing.version,amountPaise:awaitingAdminAnswer.amountPaise!,message:'This price covers the help described in your booking.'})}/> : <Button label={pricing.status==='rejected'?'Preview revised sample price · ₹275':'Preview sample admin price · ₹300'} onPress={()=>dispatch({type:'adminPrice',id:chosen.id,version:pricing.version,amountPaise:pricing.status==='rejected'?27500:30000})}/>}
     <Button variant="secondary" label="Preview sample admin question" onPress={()=>dispatch({type:'adminPrice',id:chosen.id,version:pricing.version,amountPaise:null,message:'What time should the helper arrive?'})}/>
   </>}
   {latest && (pricing.status==='offered'||pricing.status==='question') && <>
     {pricing.status==='offered' && <>
       <Button label="Accept sample price" onPress={()=>dispatch({type:'respondPrice',id:chosen.id,entryId:latest.id,response:'accept'})}/>
       <Button variant="secondary" label="Reject sample price" onPress={()=>dispatch({type:'respondPrice',id:chosen.id,entryId:latest.id,response:'reject'})}/>
     </>}
     <TextInput accessibilityLabel="Pricing message" placeholder={pricing.status==='offered'?'Your question about the price':'Your answer'} style={s.pricingInput} maxLength={2000} value={pricingMessage} onChangeText={setPricingMessage}/>
     <Button variant="secondary" label={pricing.status==='offered'?'Ask about price':'Send answer'} disabled={!pricingMessage.trim()} onPress={()=>{
       dispatch({type:'respondPrice',id:chosen.id,entryId:latest.id,response:pricing.status==='offered'?'question':'answer',message:pricingMessage});setPricingMessage('');
     }}/>
   </>}
   {chosen.status==='payment_pending' && lastOffer?.amountPaise && <Button label="Preview sample payment confirmation" onPress={()=>dispatch({type:'confirmPayment',id:chosen.id,amountPaise:lastOffer.amountPaise!})}/>}
 </Card> : null;
 const completed=state.tasks.filter(t=>t.status==='completed').length;
 const catalog=loaded(demoCategories),taskResult=loaded(tasks);
 const retry=async()=>{};
 const navigate:HomeNavigate=(href)=>{
  const path=typeof href==='string'?href:href.pathname;
  const query=path.split('?')[1]??'';
  const params=new URLSearchParams(query);
  const itemId=typeof href==='object'&&href.params?.id?String(href.params.id):params.get('id')??params.get('taskId');
  const cat=typeof href==='object'&&href.params?.category?String(href.params.category):params.get('category');
  if(itemId){setSelected(itemId);setPricingMessage('');}
  setNotice('');
  if(path.includes('create')){setCategory(cat??'custom');setPage('create');}
  else if(path.includes('services'))setPage('services');
  else if(path.includes('analytics'))setPage('analytics');
  else if(path.includes('messages')||path.includes('direct-chat')||/\/chat(?:\?|$)/.test(path))setPage('chat');
  else if(path.includes('connection-requests')){setPage('inbox');setNotice('Sign in to browse real TaskHeroes and send an enquiry. Sample booked-task chats are available below.');}
  else if(path.includes('connections'))setPage('inbox');
  else if(path.includes('track')||/\/task(?:\?|$)/.test(path))setPage('detail');
  else if(path.includes('tasks'))setPage('tasks');
  else if(path.includes('nearby'))setPage('nearby');
  else if(path.includes('addresses')||path.includes('work-location')){if(hero && state.workBase)setPoint(state.workBase);setPage('addresses');}
  else if(path.includes('profile')&&hero)setPage('hero-profile');
  else if(path.includes('profile')||path.includes('settings'))setPage('profile');
  else if(/\/home$/.test(path)||path==='/hero')setPage('home');
  else {setNotice('This account-only action is available after signing in. Demo tasks and conversations stay on this browser.');setPage('notice');}
 };
 const heroNavigate=(screen:string,id?:string)=>navigate(`/hero/${screen}${id?`?taskId=${id}`:''}` as Href);
 const showNotice=(message:string)=>{setNotice(message);};
 const inbox=state.tasks.filter(t=>['accepted','completed'].includes(t.status)).map(t=>({id:t.id,type:'task' as const,title:t.title,personName:hero?'Meera Devi':'Arun Kumar',subtitle:`${customerTask(t).task_number} · Booked task`,preview:state.messages.filter(m=>m.taskId===t.id).at(-1)?.text??'Start a conversation',updated:new Date(state.messages.filter(m=>m.taskId===t.id).at(-1)?.at??t.createdAt).toISOString()}));
 const current=chosen&&['accepted','completed'].includes(chosen.status)?chosen:state.tasks.find(t=>['accepted','completed'].includes(t.status));
 const chatData:ComponentProps<typeof TaskChatView>['data']=current?{
  owner:role,conversations:inbox.map(t=>({id:t.id,task_id:t.id,closed_at:null})),tasks:tasks.map(t=>({...t,customer_id:'customer',assigned_hero_id:'hero'})),current:{id:current.id,task_id:current.id,closed_at:null},task:{id:current.id,title:current.title,task_number:customerTask(current).task_number,customer_id:'customer',assigned_hero_id:'hero',status:customerTask(current).status},messages:state.messages.filter(m=>m.taskId===current.id).map((m,i)=>({id:i+1,sender_id:m.role,kind:'text',body:m.text,attachment_path:null,created_at:new Date(m.at).toISOString()})),participant:{name:hero?'Meera Devi':'Arun Kumar',role:hero?'customer':'hero'},access:{can_chat:true,can_call:false,reason:null},incoming:null
 }:null;
 const name=hero?'Arun Kumar':'Meera Devi';
 const navCurrent=page==='home'?'home':page==='tasks'||page==='detail'?'tasks':page==='inbox'||page==='chat'?'connections':page==='analytics'?'analytics':page==='profile'?'profile':page;
 let body;
 if(page==='home')body=hero?<HeroHomeView data={{profile:{id:'hero',full_name:name,phone:null,role:'hero',status:'active',created_at:tasks.at(-1)?.created_at??'2026-12-20T00:00:00Z'},hero:{user_id:'hero',bio:'Local errands and deliveries',is_online:state.online,kyc_status:'not_started',rating_average:0,rating_count:0,completed_tasks:completed,service_radius_m:10000,max_task_distance_m:null},tasks:heroTasks.filter(t=>t.assigned_hero_id!==null)}} content={content} navigate={heroNavigate} onToggleAvailability={()=>dispatch({type:'online',value:!state.online})} requests={<><SectionTitle title={`Find your next task · ${heroTasks.filter(task=>task.status==='requested'&&!task.assigned_hero_id).length}`}/>{heroTasks.filter(task=>task.status==='requested'&&!task.assigned_hero_id).map(task=><TaskSummary key={task.id} task={task} onNavigate={heroNavigate}/>)}{!heroTasks.some(task=>task.status==='requested')&&<Notice title="No approved requests">Admin-approved tasks in this shared demo appear here.</Notice>}</>} notifications={<><SectionTitle title="New work notifications"/>{state.tasks.filter(task=>task.approval==='approved'&&task.status==='requested'&&!task.rejected).map(task=><Card key={task.id}><Text style={s.copy}>New work available</Text><Text style={s.copy}>{task.title}</Text><Text style={s.copy}>{task.points?.map(point=>point.label).join(' → ')}</Text><Button label="Open new work" onPress={()=>{setSelected(task.id);setPage('detail');}}/></Card>)}{!state.tasks.some(task=>task.approval==='approved'&&task.status==='requested'&&!task.rejected)&&<Notice title="No new work">Approved tasks in this shared demo will appear here.</Notice>}</>}/>:<CustomerHomeView catalog={catalog} tasks={taskResult} providers={loaded([{id:'demo-business',category_id:'cleaning',business_name:'Coimbatore Home Care',short_description:'Home cleaning and everyday assistance',starting_price_paise:25000,service_areas:['Coimbatore'],provider_catalog_items:[]}])} content={content} account={loaded({profile:{full_name:name},address:{label:'Home',address_line1:'RS Puram',city:'Coimbatore'}})} navigate={navigate}/>;
 else if(page==='profile')body=hero?<HeroSettingsView name={name} email="arun@example.com" onNavigate={href=>navigate(href as Href)} onLogout={()=>router.replace('/taskhero')}/>:<CustomerProfileView profile={{id:'customer',full_name:name,phone:null,role:'customer',status:'active',avatar_path:null}} email="meera@example.com" photoEditor={<ProfilePhotoView name={name} onPick={()=>showNotice("Sign in to upload a profile photo. The demo uses a sample profile.")}/>} onLogout={()=>router.replace('/get-help')} onRetry={()=>{}} navigate={href=>navigate(href as Href)}/>;
 else if(page==='hero-profile')body=<HeroProfileView data={{profile:{id:'hero',full_name:name,phone:null,role:'hero',status:'active',created_at:tasks.at(-1)?.created_at??'2026-12-20T00:00:00Z'},hero:{user_id:'hero',bio:'Local errands and deliveries',is_online:state.online,kyc_status:'not_started',rating_average:0,rating_count:0,completed_tasks:completed,service_radius_m:10000,max_task_distance_m:null}}} email="arun@example.com" navigate={screen=>heroNavigate(screen)} onBack={()=>setPage('profile')} onLogout={()=>router.replace('/taskhero')} photoEditor={<ProfilePhotoView name={name} onPick={()=>showNotice('Sign in to upload a profile photo.')}/>} />;
 else if(page==='analytics')body=<AnalyticsView role={role} onBack={back} onOpenTask={id=>{setSelected(id);setPage('detail');}} state={{data:{tasks:hero?heroTasks.filter(t=>!!t.assigned_hero_id):heroTasks,refreshedAt:new Date(Math.max(...state.tasks.map(t=>t.createdAt),0))},loading:false,refreshing:false,error:'',reload:retry}}/>;
 else if(page==='inbox')body=<InboxView role={role} state={{data:inbox,loading:false,error:'',reload:retry}} onOpen={item=>{setSelected(item.id);setPage('chat');}} onRequests={()=>showNotice('Connection requests use live accounts. You can explore the sample booked-task chats here.')}/>;
 else if(page==='chat')body=<TaskChatView data={chatData} draft={draft} setDraft={setDraft} attachment={attachment} setAttachment={setAttachment} recording={recording} setRecording={setRecording} error={notice} setError={setNotice} photo={photo} setPhoto={setPhoto} onRetry={()=>{}} onSelect={id=>setSelected(id)} onBack={()=>setPage('inbox')} openCall={()=>showNotice('Voice and video calls need a signed-in account. This is the same chat screen with local sample messages.')} pick={()=>showNotice('Attachment sharing needs a signed-in account. No sample files are uploaded.')} onSend={()=>{if(attachment){showNotice('Media previews stay local in this demo. Sign in to send attachments.');return;}if(!current||!draft.trim())return;dispatch(demoMessageAction(current.id,role,draft));setDraft('');setAttachment(null);}}/>;

 else if(page==='review')body=<ReviewTaskView result={loaded(pendingDraft)} busy={mediaBusy} onConfirm={async ()=>{
   if(!pendingDraft)return;
   const saved=await dispatchConfirmed({type:'create',task:{
     id:pendingDraft.key,title:pendingDraft.title,description:pendingDraft.description,
     category:pendingDraft.categoryName,points:pendingDraft.points,
     paymentMethod:pendingDraft.paymentMethod??'cash',helperRequirements:pendingDraft.helperRequirements,
     budget:pendingDraft.budgetPaise===null?null:pendingDraft.budgetPaise/100,
     timing:pendingDraft.timing,scheduledFor:pendingDraft.scheduledFor,instructions:pendingDraft.instructions??null,
     createdAt:Date.now(),status:'draft',rejected:false,
   }});
   if(saved){setSelected(pendingDraft.key);setPricingMessage('');setPage('detail');}
 }} onBack={()=>setPage('create')} onViewTask={id=>{setSelected(id);setPage('detail');}}
 replaceMedia={id=>void editReviewMedia(id,true)} clearMedia={id=>void editReviewMedia(id,false)}/>;
 else if(page==='services')body=<ServicesView catalog={catalog} onBack={back} onBook={id=>{setCategory(id??'custom');setPage('create');}}/>;
 else if(page==='tasks'&&!hero)body=<CustomerTasksView result={taskResult} onTask={id=>{setSelected(id);setPage('detail');}}/>;
 else if(page==='nearby'||page==='tasks')body=<Screen><Header title="Available tasks" eyebrow="Live requests" onBack={back}/><Card><Text style={s.copy}>{state.online?'You are online. Choose a request below.':'Go online to accept a sample request.'}</Text><Button label={state.online?'Go offline':'Go online'} onPress={()=>dispatch({type:'online',value:!state.online})}/></Card>{heroTasks.filter(t=>page==='tasks'?!!t.assigned_hero_id:t.status==='requested').map(t=><TaskSummary key={t.id} task={t} onNavigate={heroNavigate}/>)}</Screen>;
 else if(page==='detail'&&chosen)body=<Screen><Header title="Task details" eyebrow={customerTask(chosen).task_number} onBack={()=>setPage(hero?'nearby':'tasks')}/>{priceReview}<TaskSummary task={heroTask(chosen)} onNavigate={heroNavigate}/>{hero&&chosen.status==='requested'?<><Button disabled={!state.online||chosen.rejected} label="Accept request" onPress={()=>dispatch({type:'accept',id:chosen.id,at:Date.now()})}/><Button variant="secondary" label="Decline request" onPress={()=>{dispatch({type:'decline',id:chosen.id,at:Date.now()});setPage('nearby');}}/></>:null}{chosen.status==='accepted'?<><Button label="Open chat" onPress={()=>setPage('chat')}/>{hero?<Card><SectionTitle title="Complete with customer code"/><Text style={s.copy}>Demo simulation · ask the customer for the code shown in their task details. No SMS is sent.</Text><Button label="Request completion code" onPress={()=>{const code=String(Math.floor(Math.random()*900000)+100000);dispatch({type:'requestCompletion',id:chosen.id,code,at:Date.now()});}}/>{chosen.completionOtp?<><Text style={s.copy}>A demo code is available in the customer’s task details. It expires after 10 minutes.</Text><TextInput accessibilityLabel="Demo completion code" placeholder="6-digit code" keyboardType="number-pad" maxLength={6} value={completionCode} onChangeText={setCompletionCode} style={s.pricingInput}/><Button label="Verify and complete" disabled={completionCode.length!==6} onPress={()=>{void dispatchConfirmed({type:'verifyCompletion',id:chosen.id,code:completionCode,at:Date.now()}).then(ok=>{if(ok){setCompletionCode('');setNotice('Code checked. The task completes only when the code matches.');}});}}/><Text style={s.copy}>Failed attempts: {chosen.completionOtp.attempts}/5</Text></>:null}</Card>:chosen.completionOtp?<Card><SectionTitle title="Your demo completion code"/><Text selectable style={s.copy}>{chosen.completionOtp.code}</Text><Text style={s.copy}>Demo only · share this code with the TaskHero after the work is finished. Expires in 10 minutes. Live codes are protected by the server.</Text></Card>:<Notice title="Completion confirmation">Your TaskHero can request a code when the work is done.</Notice>}</>:null}{!hero&&chosen.status==='requested'?<Button label="Cancel request" variant="secondary" onPress={()=>dispatch({type:'cancel',id:chosen.id,at:Date.now()})}/>:null}</Screen>;
 else if(page==='addresses')body=<Screen><Header title={hero?'Work location':'Saved addresses'} onBack={back}/><LocationField label="Task location" placeholder="Address or landmark" value={point} onChange={setPoint}/>{point?<MapplsMap points={[point]} height={220}/>:null}<Button label="Use this address" disabled={!point} onPress={()=>{if(hero&&point)dispatch({type:'setWorkBase',point});back();}}/></Screen>;
 else body=<Screen><Header title="Your Taskro" onBack={back}/><Notice title="Preview with your own account">Sign in to use account management, business profiles and support. The demo uses local sample data.</Notice><Button label="Sign in" onPress={()=>router.replace(hero?'/taskhero':'/get-help')}/></Screen>;
 return <View style={s.safe}><View style={s.banner}><Text style={s.bannerText}>{hero?'TASKHERO':'GET HELP'} DEMO · SAMPLE DATA</Text><Pressable accessibilityRole="button" accessibilityLabel="Reset demo samples" onPress={()=>{dispatch({type:"samples"});setPage("home");setNotice("");}}><Ionicons name="refresh-outline" size={17} color={colors.green}/></Pressable><Pressable accessibilityRole="button" accessibilityLabel="Exit demo" onPress={()=>router.replace(hero?'/taskhero':'/get-help')}><Ionicons name="close" size={19} color={colors.green}/></Pressable></View>{ready && Platform.OS==='web' && <View style={{flexDirection:'row',flexWrap:'wrap',gap:16,padding:10,backgroundColor:colors.mint}}><Text style={s.copy} onPress={()=>void Linking.openURL(`https://taskro-admin.vercel.app/demo?session=${demoSession(window.location.search)}`)}>Demo admin review ↗</Text><Text style={s.copy}>Shared demo · tasks expire after 24 hours. Use these links to open the same tasks.</Text><Text style={s.copy} onPress={()=>void Linking.openURL(`${hero?'https://taskroapp-eta.vercel.app/demo/get-help':'https://taskro-taskheroes.vercel.app/demo/taskhero'}?session=${demoSession(window.location.search)}`)}>{hero?'Get Help demo ↗':'TaskHero demo ↗'}</Text></View>}{!ready?<Text style={s.copy}>Loading sample activity…</Text>:null}{error?<Text accessibilityRole="alert" style={s.error}>{error}</Text>:null}{notice&&page!=='chat'?<Text accessibilityLiveRegion="polite" style={s.notice}>{notice}</Text>:null}{
   (page === 'create' || page === 'review') && <View style={page === 'review' ? { display: 'none' } : s.body}
     accessibilityElementsHidden={page === 'review'} importantForAccessibility={page === 'review' ? 'no-hide-descendants' : 'auto'}>
     <CreateTaskView catalog={catalog} paymentOptions={loaded(true)} categoryId={category} onBack={back} onDemoSubmit={async draft=>{if(dispatch({type:'saveReview',draft}))setPage('review');}}/>
   </View>
 }{!hero && page==='home' && pendingDraft && <Button label="Resume task review" onPress={()=>void resumeReview()}/>}
 {page !== 'create' && <View style={s.body} key={page}>{body}</View>}{hero?<HeroBottomNav current={page==='home'?'hero':page==='nearby'?'nearby':page==='analytics'?'analytics':page==='inbox'||page==='chat'?'connections':'settings'} onNavigate={href=>navigate(href as Href)}/>:<BottomNav current={navCurrent} onNavigate={href=>navigate(href as Href)} onBook={()=>{setCategory('custom');setPage('create');}}/>}</View>;
}
const s=StyleSheet.create({pricingInput:{padding:12,borderWidth:1,borderColor:colors.muted,borderRadius:8},safe:{flex:1,backgroundColor:colors.canvas},body:{flex:1},banner:{paddingHorizontal:20,paddingVertical:9,backgroundColor:colors.mint,flexDirection:'row',alignItems:'center',justifyContent:'space-between'},bannerText:{fontFamily:'Manrope',fontSize:9,fontWeight:'700',letterSpacing:1,color:colors.green},copy:{fontFamily:'Manrope',fontSize:13,color:colors.muted,lineHeight:21},notice:{padding:12,color:colors.green,backgroundColor:colors.mint,fontSize:12,lineHeight:20},error:{padding:12,color:colors.danger,fontSize:12}});
