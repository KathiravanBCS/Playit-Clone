import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radius, spacing } from '@/constants/theme';

export type SheetOption = { label: string; onPress: () => void; destructive?: boolean; selected?: boolean };

type Props = { visible: boolean; title?: string; options: SheetOption[]; onClose: () => void };

/** Bottom sheet menu used for "more" actions, speed and sleep timer pickers. */
export function OptionsSheet({ visible, title, options, onClose }: Props) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} supportedOrientations={['portrait', 'landscape']}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close menu" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.md }]}>
        {title ? <Text style={styles.title}>{title}</Text> : null}
        {options.map((o) => (
          <Pressable
            key={o.label}
            style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.surfaceHigh }]}
            onPress={() => {
              onClose();
              o.onPress();
            }}>
            <Text style={[styles.label, o.destructive && { color: colors.danger }, o.selected && { color: colors.accent }]}>
              {o.label}
            </Text>
          </Pressable>
        ))}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay },
  sheet: {
    backgroundColor: colors.surface,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    paddingTop: spacing.md,
  },
  title: { color: colors.textDim, fontSize: 13, paddingHorizontal: spacing.xl, paddingBottom: spacing.sm },
  row: { paddingHorizontal: spacing.xl, paddingVertical: 14 },
  label: { color: colors.text, fontSize: 16 },
});
