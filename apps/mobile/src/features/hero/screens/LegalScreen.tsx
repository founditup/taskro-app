import { StyleSheet, Text, View } from 'react-native';
import { Button, Card, Header, Screen } from '../components/HeroUI';
import { heroColors as c, heroSpace as s, heroFont } from '../theme';

const terms = [
  ['Independent contractor status','You choose when to work and which offers to accept. Taskro does not guarantee tasks, hours, or employee benefits.'],
  ['Proof integrity','Edited, recycled, staged, or fraudulent proof is prohibited and may lead to payment hold, removal, and legal escalation.'],
  ['Optional identity verification','Aadhaar/PAN uploads are optional and never required to go online or accept work. If you choose to submit a document, an administrator may review it for a verified badge. Other safety checks still apply.'],
  ['Cash reconciliation','Cash collected from customers is recorded against the task and deducted from wallet settlements. Report any mismatch before completing the task.'],
  ['Safety and privacy','Use customer information only to complete the assigned task. Never retain addresses, documents, images, or contact details.'],
];

export function LegalScreen({onBack}:{onBack?:()=>void}) {
  return <Screen><Header title="TaskHero agreement" eyebrow="Terms & compliance" onBack={onBack}/><View style={styles.banner}><Text style={styles.bannerTitle}>Clear rules protect every task</Text><Text style={styles.bannerCopy}>These terms apply to TaskHeroes operating as independent service providers in India.</Text></View>{terms.map(([title,body],index)=><Card key={title}><View style={styles.row}><View style={styles.number}><Text style={styles.numberText}>{index+1}</Text></View><View style={styles.copy}><Text style={styles.title}>{title}</Text><Text style={styles.body}>{body}</Text></View></View></Card>)}<Button label="I understand the TaskHero agreement"/></Screen>;
}
const styles=StyleSheet.create({banner:{backgroundColor:c.primary,padding:s.xl,borderRadius:28},bannerTitle:{fontFamily:heroFont,color:'#fff',fontSize:32,lineHeight:39,letterSpacing:-0.8,fontWeight: "700"},bannerCopy:{fontFamily:heroFont,color:'#FFFFFF',fontSize:14,lineHeight:22,marginTop:7},row:{flexDirection:'row',gap:s.md},number:{width:30,height:30,borderRadius:15,backgroundColor:c.lime,alignItems:'center',justifyContent:'center'},numberText:{fontFamily:heroFont,color:c.ink,fontWeight: "700"},copy:{flex:1},title:{fontFamily:heroFont,color:c.ink,fontSize:17,fontWeight: "700"},body:{fontFamily:heroFont,color:c.muted,fontSize:14,lineHeight:22,marginTop:6}});
