import { Platform, Text, View } from 'react-native';
import { Body, Button, Card, Header, Screen } from '../customer/ui';
import { useDemo } from './useDemo';
import { demoSession } from './bridge';
export default function DemoAdmin() {
  const { state, ready, error, dispatch, dispatchConfirmed } = useDemo();
  const session = Platform.OS === 'web' ? demoSession(window.location.search) : 'shared-demo';
  return <Screen><Header title="Demo task review" />
    <Body>Simulated activity · no production records</Body>
    {session && <View style={{gap:12}}><Text onPress={()=>{if(Platform.OS==='web')window.open(`https://taskroapp-eta.vercel.app/demo/get-help?session=${session}`,'_blank','noopener');}}>Open Get Help demo ↗</Text><Text onPress={()=>{if(Platform.OS==='web')window.open(`https://taskro-taskheroes.vercel.app/demo/taskhero?session=${session}`,'_blank','noopener');}}>Open TaskHero demo ↗</Text></View>}
    <Body>Post a task in Get Help, approve it here, then open TaskHero to accept it. Use the shared scenario links below. Demo session {session}.</Body>
    {!ready && <Body>Connecting to shared demo…</Body>}{!!error && <Text accessibilityRole="alert">{error}</Text>}
    {state.tasks.map(task => <Card key={task.id}><Text style={{fontSize:20,fontWeight:'700'}}>{task.title}</Text><Body>{task.description}</Body>
      <Body>{task.category} · {task.approval === 'pending' ? 'Awaiting admin approval' : task.status.replaceAll('_',' ')}</Body>
      <Body>Budget · {task.budget == null ? 'Not specified' : `₹${task.budget}`}</Body>
      {task.points?.map((point,index)=><Body key={index}>{index+1}. {point.label}</Body>)}
      {task.approval === 'pending' && task.status === 'draft' && <Button label="Approve and send to TaskHeroes" onPress={()=>void dispatchConfirmed({type:'approve',id:task.id})}/>}
    </Card>)}
    {ready && !state.tasks.length && <Body>No demo tasks yet. Book a task in Get Help.</Body>}
    <View><Button label="Reset demo samples" variant="secondary" onPress={()=>dispatch({type:'samples'})}/></View>
  </Screen>;
}
