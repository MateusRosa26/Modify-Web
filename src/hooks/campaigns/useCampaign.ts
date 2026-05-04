import { useQuery } from '@tanstack/react-query';
import { supabase } from '@lib/supabase';
import type { Campaign } from '@/types/campaign';

export interface UseCampaignOptions {
  enabled?: boolean;
}

export function useCampaign(slug: string | undefined, options: UseCampaignOptions = {}) {
  return useQuery({
    queryKey: ['campaign', 'by-slug', slug],
    queryFn: async (): Promise<Campaign | null> => {
      if (!slug) return null;
      const { data, error } = await supabase
        .from('campaigns')
        .select('*')
        .eq('slug', slug)
        .maybeSingle();
      if (error) throw error;
      return data as Campaign | null;
    },
    enabled: (options.enabled ?? true) && !!slug,
    staleTime: 5 * 60_000,
  });
}
