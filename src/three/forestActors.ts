export type InspectableSubjectKey = 'boy' | 'girl' | 'trees' | 'pond' | 'star';

export interface InspectableMetadata {
  key: InspectableSubjectKey;
  title: string;
  subtitle: string;
  detail: string;
  focusOffset: [number, number, number];
}

export const INSPECTABLE_INFO: Record<InspectableSubjectKey, InspectableMetadata> = {
  boy: {
    key: 'boy',
    title: 'Boy Star Spirit',
    subtitle: 'Celestial Wanderer',
    detail: 'Born from the last falling star; every footstep awakens dormant forest blooms before his unstable light dims.',
    focusOffset: [0, 1.0, 0],
  },
  girl: {
    key: 'girl',
    title: 'Girl Nature Spirit',
    subtitle: 'Guardian of the Woods',
    detail: 'Embodiment of living moonlight and emerald growth; her grief transforms into the forest-restoring wave.',
    focusOffset: [0, 1.0, 0],
  },
  trees: {
    key: 'trees',
    title: 'Ancient Grove Trees',
    subtitle: 'Moonlit Cedar & Pine Ring',
    detail: 'Sculpted bark trunks and tiered canopies shift from winter slate to luminous emerald as spirit energy spreads.',
    focusOffset: [0, 2.5, 0],
  },
  pond: {
    key: 'pond',
    title: 'Moonlit Clearing Pond',
    subtitle: 'Reflective Mirror Basin',
    detail: 'Physical clearcoat water ripples mirror the crescent moon, drifting twilight mist, and spirits along the shore.',
    focusOffset: [0, 0.2, 0],
  },
  star: {
    key: 'star',
    title: 'The Last Falling Star',
    subtitle: 'Meteor Core',
    detail: 'Plunged from the fading cosmos to spark new life inside the quiet midnight clearing.',
    focusOffset: [0, 0.5, 0],
  },
};
