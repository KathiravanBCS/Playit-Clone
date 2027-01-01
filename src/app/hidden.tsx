import { FlatList, View } from 'react-native';

import { EmptyState } from '@/components/EmptyState';
import { MediaRow } from '@/components/MediaRow';
import { colors } from '@/constants/theme';
import { listHidden, setHidden } from '@/lib/library';
import { useLibraryQuery } from '@/lib/useAsync';

/** Hidden items only leave the library view; tap to bring one back. */
export default function HiddenScreen() {
  const { data, loading } = useLibraryQuery(listHidden, [], []);
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <FlatList
        data={data}
        keyExtractor={(m) => m.id}
        renderItem={({ item }) => <MediaRow item={item} onPress={() => setHidden(item.id, false)} />}
        ListEmptyComponent={loading ? undefined : <EmptyState icon="eye-off-outline" title="Nothing hidden" body="Tap a hidden item to show it again." />}
      />
    </View>
  );
}
