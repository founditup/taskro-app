import { Ionicons } from '@expo/vector-icons';
import { Image, View, type ImageSourcePropType } from 'react-native';
import { ServiceArt, TaskroArt, type TaskroArtwork } from './ServiceArt';
import { colors } from './theme';
export function CatalogArt({ slug }: {
    slug: string;
}) {
    if (slug === 'pickup' || slug === 'shopping' || slug === 'assistant' || slug === 'custom')
        return <ServiceArt category={slug}/>;
    const supplied: Record<string, TaskroArtwork> = { groceries: 'groceries', cleaning: 'cleaning', 'home-cleaning': 'cleaning', moving: 'moving', 'moving-help': 'moving', errands: 'errands', medicine: 'medicine', 'medicine-pickup': 'medicine', repairs: 'repairs' };
    if (supplied[slug]) return <TaskroArt artwork={supplied[slug]}/>;
    const images: Record<string, ImageSourcePropType> = {
        plumbing: require('../../../assets/services/plumbing-v1.jpg'),
        electrician: require('../../../assets/services/electrician-v1.jpg'),
        beauty: require('../../../assets/services/beauty-v1.jpg'),
        'beauty-grooming': require('../../../assets/services/beauty-v1.jpg'),
    };
    const art = images[slug];
    if (art) return <Image source={art} resizeMode="cover" style={{ width: '100%', height: '100%' }} accessibilityLabel={`${slug.replace(/-/g, ' ')} service`}/>;
    return <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.mint }}><Ionicons name="briefcase-outline" size={52} color={colors.green}/></View>;
}
