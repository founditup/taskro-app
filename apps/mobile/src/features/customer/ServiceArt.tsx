import { useState } from 'react';
import { Image, View } from 'react-native';
export type ServiceCategory = 'pickup' | 'shopping' | 'assistant' | 'custom';
export type TaskroArtwork = 'groceries' | 'cleaning' | 'moving' | 'errands' | 'medicine' | 'repairs';
const cells = { groceries: [0, 0], cleaning: [1, 0], moving: [2, 0], errands: [0, 1], medicine: [1, 1], repairs: [2, 1] } as const;
/** Render a single cell from the supplied desktop artwork without stretching it. */
export function TaskroArt({ artwork }: { artwork: TaskroArtwork }) {
  const [size, setSize] = useState({ width: 0, height: 0 });
  const width = Math.min(size.width, size.height * 2 / 3);
  const height = width * 1.5;
  const [x, y] = cells[artwork];
  return <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{ flex: 1, overflow: 'hidden', backgroundColor: '#f3f5ec' }} onLayout={event => setSize(event.nativeEvent.layout)}>
    {width > 0 && <View style={{ position: 'absolute', width, height, left: (size.width - width) / 2, top: (size.height - height) / 2, overflow: 'hidden' }}><Image source={require('../../../assets/taskro-desktop/service-illustrations.png')} style={{ position: 'absolute', width: width * 3, height: height * 2, left: -x * width, top: -y * height }} resizeMode="stretch"/></View>}
  </View>;
}
export function ServiceArt({ category }: { category: ServiceCategory }) {
  if (category === 'pickup' || category === 'shopping') return <TaskroArt artwork={category === 'pickup' ? 'errands' : 'groceries'}/>;
  return <Image source={category === 'assistant' ? require('../../../assets/illustrations/assistant-v2.jpg') : require('../../../assets/illustrations/custom-v2.jpg')} style={{ width: '100%', height: '100%' }} resizeMode="cover" accessibilityLabel={category === 'assistant' ? 'A TaskHero helping organise everyday tasks' : 'A TaskHero assembling a shelf for a custom task'}/>;
}
