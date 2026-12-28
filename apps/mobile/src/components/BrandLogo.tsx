import { Image, type ImageStyle, type StyleProp } from 'react-native';

const sources = {
  full: require('../../assets/brand/taskro-logo-v2.png'),
  mark: require('../../assets/brand/taskro-mark-v2.png'),
} as const;

export function BrandLogo({ variant = 'full', style }: { variant?: keyof typeof sources; style?: StyleProp<ImageStyle> }) {
  return <Image source={sources[variant]} style={style} resizeMode="contain" accessibilityLabel="Taskro — Your day. A little easier." />;
}
