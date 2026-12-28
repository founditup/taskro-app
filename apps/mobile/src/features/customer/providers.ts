import { useCallback } from 'react';
import { requireSupabase } from '../../lib/supabase';
import { rows, useLive } from './live';
export type Provider = {
    id: string;
    category_id: string;
    business_name: string;
    short_description: string;
    starting_price_paise: number | null;
    service_areas: string[];
    provider_catalog_items: {
        id: string;
        title: string;
        description: string;
        price_paise: number;
        review_status: string;
    }[];
};
export function useProviders() { return useLive(useCallback(() => rows<Provider>(requireSupabase().from('service_provider_profiles').select('id,category_id,business_name,short_description,starting_price_paise,service_areas,provider_catalog_items(id,title,description,price_paise,review_status)').eq('review_status', 'approved').order('published_at', { ascending: false })), []), ['service_provider_profiles', 'provider_catalog_items']); }
