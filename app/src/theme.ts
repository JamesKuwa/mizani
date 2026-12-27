import { Platform } from 'react-native';

/**
 * Mizani palette (brand logo A, chosen by the owner 2026-12-27): terracotta #B8441F,
 * cream #F6EFE3, saffron gold #E8A33D, deep ink #2A1A14, muted #8A766B, success #2F7D4F.
 * Supporting tones (ocean teal, clay, sand) are used for region gradients and wallet passes.
 */
export const colors = {
  cream: '#F6EFE3',
  bg: '#F6EFE3', // cream (page background, text on primary)
  card: '#FFFFFF',
  ink: '#2A1A14', // deep ink
  ink2: '#4E3A30',
  muted: '#8A766B',
  line: '#E7DCCB',
  primary: '#B8441F', // terracotta (brand)
  primaryDeep: '#963515',
  accent: '#E8A33D', // saffron gold (highlight; ink text on it)
  accentDeep: '#CC8A26',
  blush: '#F5D9C4', // sunset clay tint
  blushSoft: '#FBEDE2',
  acacia: '#2F7D4F', // success / acacia green
  acaciaSoft: '#E3EEDF',
  ocean: '#1F6F78', // Indian Ocean teal
  oceanSoft: '#DDEDEE',
  sky: '#EEF1F1',
  coral: '#E0644A',
  sand: '#F1E6D4',
  dark: '#1B110C', // night over the Mara
  dark2: '#2B1D16',
  clay: '#B0613C',
  ochre: '#E3B36A',
  success: '#2F7D4F',
  danger: '#C8372D',
  overlay: 'rgba(27,17,12,0.48)',
};

/** Gradients for venue cards with no media yet, picked by region so the feed still reads well. */
export const regionGradients: Record<string, readonly [string, string, string]> = {
  nairobi: ['#3F6B4A', '#7A8F4E', '#E3B36A'], // Karen/Ngong forest to grassland
  central: ['#2F5D3A', '#5E8B4F', '#C9D7A3'], // tea and highlands
  rift: ['#963515', '#B8441F', '#E8A33D'], // escarpment dusk
  coast: ['#1F6F78', '#4BA3A6', '#F1E6D4'], // reef to sand
  default: ['#4E3A30', '#B8441F', '#E8A33D'],
};

export const radii = { sm: 12, md: 18, lg: 26, xl: 34, pill: 999 };

export const fonts = {
  display: 'Fraunces_600SemiBold',
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semibold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  serif: 'Fraunces_600SemiBold',
  serifItalic: 'Fraunces_400Regular_Italic',
  poster: 'Anton_400Regular', // countdown digits
};

export const shadow = Platform.select({
  ios: { shadowColor: '#3A1E10', shadowOpacity: 0.1, shadowRadius: 18, shadowOffset: { width: 0, height: 8 } },
  android: { elevation: 4 },
  default: { boxShadow: '0 8px 24px rgba(58,30,16,0.10)' } as object,
}) as object;

export const shadowStrong = Platform.select({
  ios: { shadowColor: '#3A1E10', shadowOpacity: 0.18, shadowRadius: 24, shadowOffset: { width: 0, height: 12 } },
  android: { elevation: 10 },
  default: { boxShadow: '0 12px 32px rgba(58,30,16,0.18)' } as object,
}) as object;

/** Matches the regions table (supabase/seed.sql). */
export const REGIONS = [
  { slug: 'nairobi', name: 'Nairobi & Karen/Ngong' },
  { slug: 'central', name: 'Central Kenya' },
  { slug: 'rift', name: 'Rift Valley' },
  { slug: 'coast', name: 'Coast' },
] as const;

/** Vibe tags used on venues.vibes (docs/SPEC.md). */
export const VIBES = [
  { id: 'romantic', label: 'Romantic', icon: 'heart-outline' },
  { id: 'family', label: 'Family', icon: 'people-outline' },
  { id: 'group_villa', label: 'Group villa', icon: 'home-outline' },
  { id: 'workation', label: 'Workation', icon: 'laptop-outline' },
  { id: 'adventure', label: 'Adventure', icon: 'trail-sign-outline' },
  { id: 'culture', label: 'Culture', icon: 'color-palette-outline' },
] as const;

/** budget_tier enum. */
export const BUDGETS = [
  { id: 'under_3k', label: 'Under 3k' },
  { id: '3k_10k', label: '3k–10k' },
  { id: 'luxury', label: 'Luxury' },
] as const;

export const ORIGINS = [
  { slug: 'nairobi', name: 'Nairobi' },
  { slug: 'mombasa', name: 'Mombasa' },
] as const;
