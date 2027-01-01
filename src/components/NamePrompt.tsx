import { useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { colors, radius, spacing } from '@/constants/theme';

type Props = { visible: boolean; title: string; initial?: string; onSubmit: (name: string) => void; onClose: () => void };

/** Cross-platform text prompt (Alert.prompt is iOS only). */
export function NamePrompt(props: Props) {
  // Remount the form each time it opens, so it starts from `initial`.
  return props.visible ? <PromptBody {...props} /> : null;
}

function PromptBody({ visible, title, initial = '', onSubmit, onClose }: Props) {
  const [name, setName] = useState(initial);
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined} style={styles.backdrop}>
        <View style={styles.card}>
          <Text style={styles.title}>{title}</Text>
          <TextInput
            autoFocus
            value={name}
            onChangeText={setName}
            placeholder="Name"
            placeholderTextColor={colors.textDim}
            style={styles.input}
            onSubmitEditing={() => name.trim() && (onSubmit(name.trim()), onClose())}
          />
          <View style={styles.actions}>
            <Pressable onPress={onClose}>
              <Text style={styles.cancel}>Cancel</Text>
            </Pressable>
            <Pressable
              disabled={!name.trim()}
              onPress={() => {
                onSubmit(name.trim());
                onClose();
              }}>
              <Text style={[styles.ok, !name.trim() && { opacity: 0.4 }]}>Save</Text>
            </Pressable>
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'center', padding: spacing.xl },
  card: { backgroundColor: colors.surface, borderRadius: radius.lg, padding: spacing.xl, gap: spacing.md },
  title: { color: colors.text, fontSize: 17, fontWeight: '600' },
  input: { color: colors.text, borderBottomColor: colors.accent, borderBottomWidth: 1, paddingVertical: spacing.sm, fontSize: 16 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: spacing.xl, marginTop: spacing.sm },
  cancel: { color: colors.textDim, fontSize: 15 },
  ok: { color: colors.accent, fontSize: 15, fontWeight: '600' },
});
