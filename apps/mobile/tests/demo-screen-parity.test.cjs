/* global __dirname */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),ts=require('typescript');
const root=path.resolve(__dirname,'..');
function moduleFile(file,modules={}){
 const exports={};vm.runInNewContext(ts.transpileModule(fs.readFileSync(path.join(root,file),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022}}).outputText,{exports,Date,Math,URLSearchParams,require:id=>{if(id==='react/jsx-runtime')return require(id);if(id in modules)return modules[id];throw Error('Unexpected dependency '+id);}});return exports;
}
const model=moduleFile('src/features/demo/model.ts',{'../hero/eligibility':moduleFile('src/features/hero/eligibility.ts')}),adapters=moduleFile('src/features/demo/presentationData.ts',{'../customer/helperRequirements':moduleFile('src/features/customer/helperRequirements.ts')});
function mount(role,initial){
 let store=initial??model.sampleDemo(),cursor=0,slots=[],tree;
 const components=['HeroProfileView','ProfilePhotoView','CustomerHomeView','CustomerTasksView','CustomerProfileView','CreateTaskView','ReviewTaskView','ServicesView','HeroSettingsView','HeroHomeView','TaskSummary','BottomNav','HeroBottomNav','AnalyticsView','InboxView','TaskChatView','Button','Card','Header','Screen','SectionTitle','Notice','MapplsMap','LocationField'];
 const views=Object.fromEntries(components.map(n=>[n,Symbol(n)]));
 const deps={'./bridge':{demoSession:()=>''},'../customer/taskMedia':{draftMedia:d=>[...(d.media?[d.media]:[]),...(d.recordings??[])]},react:{useState(initial){const i=cursor++;if(!(i in slots))slots[i]=initial;return[slots[i],v=>slots[i]=typeof v==='function'?v(slots[i]):v];}},'react-native':{Platform:{OS:'native'},Linking:{openURL:async()=>{}},Pressable:'Pressable',Text:'Text',TextInput:'TextInput',View:'View',StyleSheet:{create:x=>x}},'expo-router':{router:{push(){throw Error('Demo navigation escaped to live router');},replace(){}}},'@expo/vector-icons':{Ionicons:'Icon'},'../customer/theme':{colors:{}},'./model':model,'./presentationData':adapters,'./useDemo':{useDemo:()=>({state:store,ready:true,error:'',dispatch:a=>store=model.updateDemo(store,a),dispatchConfirmed:async a=>{store=model.updateDemo(store,a);return true;}})},'../content/HomeContent':{useHomeContent:()=>({slides:[],promotions:[],hero:undefined,heroSlides:[],error:'',refresh:async()=>{}})}};
 for(const [file,names] of Object.entries({'../../../app/(customer)/home':['CustomerHomeView'],'../../../app/(customer)/tasks':['CustomerTasksView'],'../../../app/(customer)/profile':['CustomerProfileView'],'../../../app/(customer)/create':['CreateTaskView'],'../../../app/(customer)/review':['ReviewTaskView'],'../../../app/(customer)/services':['ServicesView'],'../../../app/hero/settings':['HeroSettingsView'],'../hero/screens/LiveAccount':['HeroProfileView'],'../profile/ProfilePhotoEditor':['ProfilePhotoView'],'../hero/screens/LiveTasks':['HeroHomeView','TaskSummary'],'../customer/BottomNav':['BottomNav'],'../hero/HeroBottomNav':['HeroBottomNav'],'../analytics/AnalyticsDashboard':['AnalyticsView'],'../chat/InboxScreen':['InboxView'],'../chat/TaskChatScreen':['TaskChatView'],'../hero/components/HeroUI':['Button','Card','Header','Screen','SectionTitle'],'../hero/components/LiveUI':['Notice'],'../maps':['MapplsMap','LocationField']}))deps[file]=Object.fromEntries(names.map(n=>[n,views[n]]));
 const {DemoExperience}=moduleFile('src/features/demo/DemoExperience.tsx',deps);
 const host={render(){cursor=0;tree=DemoExperience({role});return host;},find(name,label){let found;function walk(n){if(!n||typeof n!=='object')return;if(Array.isArray(n)){n.forEach(walk);return;}if(n.type===(views[name]??name)&&(!label||n.props.label===label))found=n;walk(n.props?.children);}walk(tree);return found;},store:()=>store};return host.render();
}
test('customer demo uses production home, service, booking and task views',async()=>{
 const h=mount('customer');assert.ok(h.find('CustomerHomeView'));assert.ok(h.find('BottomNav'));assert.equal(h.find('HeroBottomNav'),undefined);
 h.find('CustomerHomeView').props.navigate('/(customer)/services');h.render();assert.ok(h.find('ServicesView'));
 h.find('ServicesView').props.onBook('custom');h.render();assert.ok(h.find('CreateTaskView'));
 await h.find('CreateTaskView').props.onDemoSubmit({key:'local-test-request',title:'Local preview task',description:'Sample only',categoryName:'Custom Task',points:[{latitude:11.0168,longitude:76.9558,label:'Store'}],timing:'scheduled',scheduledFor:'2099-01-02T04:30:00Z',budgetPaise:null,helperRequirements:{helperType:'heavy',vehicle:'4w',vehicleMode:'driving_only',durationUnit:'hours',durationCount:null}});h.render();assert.ok(h.find('ReviewTaskView'));
 assert.equal(h.store().tasks.length,3);
 const reopened=mount('customer',JSON.parse(JSON.stringify(h.store())));
 reopened.find('Button','Resume task review').props.onPress();reopened.render();
 assert.equal(reopened.find('ReviewTaskView').props.result.data.scheduledFor,'2099-01-02T04:30:00Z');
 await h.find('ReviewTaskView').props.onConfirm();h.render();assert.equal(h.store().tasks[0].pricing.status,'pending');assert.ok(h.find('TaskSummary'));assert.equal(h.store().tasks[0].title,'Local preview task');
 const heroCanSee = () => {
  const hero=mount('hero',{...h.store(),online:true});
  hero.find('HeroBottomNav').props.onNavigate('/hero/task?taskId=local-test-request');
  return !!hero.render().find('TaskSummary');
 };
 assert.equal(heroCanSee(),false);
 assert.equal(h.store().reviewDraft,undefined);
 assert.equal(h.find('TaskSummary').props.task.timing,'scheduled');
 assert.equal(h.find('TaskSummary').props.task.scheduled_for,'2099-01-02T04:30:00Z');
 assert.equal(h.store().tasks[0].budget,null);
 assert.equal(h.find('Button','Preview sample admin question'),undefined);
 const approved=model.updateDemo(h.store(),{type:'approve',id:'local-test-request'});
 const approvedCustomer=mount('customer',approved);
 approvedCustomer.find('BottomNav').props.onNavigate('/(customer)/track?id=local-test-request');
 approvedCustomer.render();
 assert.equal(model.heroVisible(approved.tasks[0],false),true);
 assert.equal(approvedCustomer.find('TaskSummary').props.task.customer_budget_paise,null);
 assert.equal(h.store().tasks[0].helperRequirements.vehicleMode,'driving_only');

});
test('hero demo uses production home and navigation; availability only changes local state',()=>{
 const h=mount('hero');assert.ok(h.find('HeroHomeView'));assert.ok(h.find('HeroBottomNav'));assert.equal(h.find('BottomNav'),undefined);
 h.find('HeroHomeView').props.onToggleAvailability();h.render();assert.equal(h.store().online,true);assert.equal(h.find('HeroHomeView').props.data.hero.is_online,true);
 h.find('HeroBottomNav').props.onNavigate('/hero/analytics');h.render();assert.ok(h.find('AnalyticsView'));
 h.find('HeroBottomNav').props.onNavigate('/hero/settings');h.render();assert.ok(h.find('HeroSettingsView'));
});
test('demo inbox and conversation reuse production views and keep messages local',()=>{
 const h=mount('customer');h.find('BottomNav').props.onNavigate('/(customer)/connections');h.render();assert.ok(h.find('InboxView'));
 h.find('InboxView').props.onOpen({id:'sample-parcel'});h.render();const chat=h.find('TaskChatView');assert.ok(chat);assert.equal(chat.props.data.owner,'customer');
 chat.props.setDraft('A message in the shared UI');h.render();h.find('TaskChatView').props.onSend();h.render();assert.equal(h.store().messages.at(-1).text,'A message in the shared UI');assert.equal(h.find('TaskChatView').props.data.messages.at(-1).body,'A message in the shared UI');
});
test('customer account demo uses the production profile view',()=>{const h=mount('customer');h.find('BottomNav').props.onNavigate('/(customer)/profile');h.render();assert.ok(h.find('CustomerProfileView'));});

test('nearby list shows approved requests offline without payment or geographic gating',()=>{
 const task={...model.sampleDemo().tasks[0],paymentMethod:'cash',approval:'pending',status:'draft'};
 const nearby=state=>{
  const h=mount('hero',state);h.find('HeroBottomNav').props.onNavigate('/hero/nearby');return h.render().find('TaskSummary');
 };
 const state={...model.emptyDemo(),tasks:[task]};
 assert.equal(nearby(state),undefined);
 const approved=model.updateDemo(state,{type:'approve',id:task.id});
 assert.ok(nearby({...approved,online:false,workBase:{latitude:13,longitude:80}}));
 assert.equal(nearby(approved).props.task.task_payment,undefined);
});

test('customer navigation centers the booking action and opens the correct flow', () => {
 const liveRoutes = [];
 const {BottomNav} = moduleFile('src/features/customer/BottomNav.tsx', {
  'react-native': {View:'View', Text:'Text', Pressable:'Pressable', StyleSheet:{create: styles => styles}},
  'expo-router': {useSegments: () => ['(customer)', 'home'], router:{push: href => liveRoutes.push(href)}},
  '@expo/vector-icons': {Ionicons:'Icon'},
  'react-native-safe-area-context': {useSafeAreaInsets: () => ({bottom:0})},
  './theme': {colors:{}},
  '../calls/callPresentation': {useCallPresentation: () => false},
 });
 const actions = Array.from(BottomNav().props.children);
 assert.deepEqual(actions.map(item => item.props.accessibilityLabel), ['Home','Tasks','Book a TaskHero','Chats','Account']);
 actions[2].props.onPress();
 let demoBookings = 0;
 BottomNav({onBook: () => demoBookings++}).props.children[2].props.onPress();
 assert.equal(demoBookings, 1);
 assert.deepEqual(liveRoutes, ['/(customer)/create']);
});
