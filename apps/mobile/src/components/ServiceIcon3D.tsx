import { Image, type ImageSourcePropType } from 'react-native';
const icons: Record<string, ImageSourcePropType> = {
  shopping: require('../../assets/icons-3d/shopping.png'), cleaning: require('../../assets/icons-3d/cleaning.png'),
  moving: require('../../assets/icons-3d/moving.png'), pickup: require('../../assets/icons-3d/pickup.png'),
  medicine: require('../../assets/icons-3d/medicine.png'), repairs: require('../../assets/icons-3d/repairs.png'),
};
export function ServiceIcon3D({ slug, size = 72 }: { slug: string; size?: number }) {
  const key = /shop|grocer/.test(slug) ? 'shopping' : /clean/.test(slug) ? 'cleaning' : /pickup|deliver|collect/.test(slug) ? 'pickup' : /medic|assistant/.test(slug) ? 'medicine' : /plumb|electric|repair|custom/.test(slug) ? 'repairs' : 'moving';
  return <Image source={icons[key]} resizeMode="contain" style={{ width: size, height: size }} accessible={false}/>;
}
