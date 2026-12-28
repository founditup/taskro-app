import { router } from 'expo-router';
import { Body, Button, Card, Header, Screen } from '../../src/features/customer/ui';

export default function HeroInfo() {

  return <Screen><Header title="TaskHero business profiles" back={false} /><Card><Body>Business profiles belong to TaskHero accounts. TaskHeroes can list their services and submit a business for review from Account.</Body><Body>Your current account type stays the same. Contact support if you need help joining as a TaskHero.</Body></Card><Button label="Open Hero Account" onPress={() => router.replace('/hero/settings')} /></Screen>;
}
