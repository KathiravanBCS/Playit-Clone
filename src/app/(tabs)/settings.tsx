import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';

import { OptionsSheet, type SheetOption } from '@/components/OptionsSheet';
import { colors, spacing } from '@/constants/theme';
import { importFiles, libraryVersion, scanLibrary } from '@/lib/library';
import { settings, updateSettings } from '@/lib/settings';
import { useStore } from '@/lib/store';

export default function SettingsScreen() {
  const s = useStore(settings, (x) => x);
  const scanning = useStore(libraryVersion, (x) => x.scanning);
  const [sheet, setSheet] = useState<{ title: string; options: SheetOption[] } | null>(null);

  const picker = (title: string, values: number[], current: number, fmt: (n: number) => string, key: 'seekStepSeconds' | 'defaultVideoRate' | 'subtitleSize') =>
    setSheet({
      title,
      options: values.map((v) => ({ label: fmt(v), selected: v === current, onPress: () => updateSettings({ [key]: v }) })),
    });

  return (
    <ScrollView style={styles.screen} contentContainerStyle={{ paddingBottom: 40 }}>
      <Section title="Video">
        <Toggle label="Resume where I left off" value={s.resumeVideos} onChange={(v) => updateSettings({ resumeVideos: v })} />
        <Toggle
          label="Keep playing audio when I leave the app"
          value={s.videoBackgroundPlay}
          onChange={(v) => updateSettings({ videoBackgroundPlay: v })}
        />
        <Row label="Double-tap seek" value={`${s.seekStepSeconds}s`} onPress={() => picker('Double-tap seek', [5, 10, 15, 30], s.seekStepSeconds, (n) => `${n} seconds`, 'seekStepSeconds')} />
        <Row label="Default speed" value={`${s.defaultVideoRate}×`} onPress={() => picker('Default speed', [0.5, 0.75, 1, 1.25, 1.5, 2], s.defaultVideoRate, (n) => `${n}×`, 'defaultVideoRate')} />
        <Row label="Subtitle size" value={`${s.subtitleSize}`} onPress={() => picker('Subtitle size', [14, 16, 18, 22, 26], s.subtitleSize, (n) => `${n} pt`, 'subtitleSize')} />
      </Section>
      <Section title="Library">
        <Row label={scanning ? 'Scanning…' : 'Rescan device'} onPress={() => scanLibrary().then((r) => Alert.alert('Library updated', `${r.added} new or changed, ${r.removed} removed.`)).catch((e) => Alert.alert('Scan failed', String(e)))} />
        <Row label="Import files" onPress={() => importFiles().catch((e) => Alert.alert('Import failed', String(e)))} />
        <Row label="Hidden items" onPress={() => router.push('/hidden')} />
      </Section>
      <Section title="Privacy">
        <Text style={styles.note}>
          No ads, no analytics, no trackers and no account. Your library, playlists and watch history stay in a local database on
          this device. The app only reads your media files; it never deletes, moves or converts them to a private format.
        </Text>
      </Section>
      <OptionsSheet visible={!!sheet} title={sheet?.title} options={sheet?.options ?? []} onClose={() => setSheet(null)} />
    </ScrollView>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  );
}

function Row({ label, value, onPress }: { label: string; value?: string; onPress: () => void }) {
  return (
    <Pressable style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surface }]} onPress={onPress}>
      <Text style={styles.label}>{label}</Text>
      {value ? <Text style={styles.value}>{value}</Text> : null}
    </Pressable>
  );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <View style={styles.row}>
      <Text style={[styles.label, { flex: 1 }]}>{label}</Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.accent, false: colors.border }} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.bg },
  section: { paddingTop: spacing.lg },
  sectionTitle: { color: colors.accent, fontSize: 13, fontWeight: '600', paddingHorizontal: spacing.lg, paddingBottom: spacing.xs },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: spacing.lg, paddingVertical: 14 },
  label: { color: colors.text, fontSize: 15 },
  value: { color: colors.textDim, fontSize: 14 },
  note: { color: colors.textDim, fontSize: 13, lineHeight: 19, paddingHorizontal: spacing.lg },
});
