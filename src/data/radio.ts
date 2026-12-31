import type { RadioStation } from '../game/types';

export const RADIO_STATIONS: RadioStation[] = [
  {
    id: 'sanaa_classic',
    name: 'صنعاء الطرب',
    subtitle: 'عود وألحان تراثية',
    freq: '96.5 FM',
    // ضع ملف MP3 حقيقي في public/assets/audio/radio/sanaa_classic.mp3 وفك التعليق:
    // audioUrl: '/assets/audio/radio/sanaa_classic.mp3',
    synthScale: [293.66, 329.63, 349.23, 440, 392, 349.23, 329.63, 293.66],
    tempoMs: 460,
  },
  {
    id: 'aden_wave',
    name: 'عدن الساحل',
    subtitle: 'جلسات بحرية هادئة',
    freq: '101.2 FM',
    // audioUrl: '/assets/audio/radio/aden_wave.mp3',
    synthScale: [261.63, 311.13, 392, 349.23, 311.13, 293.66, 261.63, 392],
    tempoMs: 520,
  },
  {
    id: 'mabar_road',
    name: 'طريق السفر',
    subtitle: 'إيقاعات خط حزيز ومعبر',
    freq: '104.8 FM',
    // audioUrl: '/assets/audio/radio/mabar_road.mp3',
    synthScale: [329.63, 392, 440, 493.88, 440, 392, 329.63, 293.66],
    tempoMs: 390,
  },
  {
    id: 'hadhrami_dan',
    name: 'الدان الحضرمي',
    subtitle: 'أمسيات وادي حضرموت',
    freq: '92.4 FM',
    // audioUrl: '/assets/audio/radio/hadhrami_dan.mp3',
    synthScale: [246.94, 293.66, 329.63, 369.99, 329.63, 293.66, 246.94, 293.66],
    tempoMs: 560,
  },
];
