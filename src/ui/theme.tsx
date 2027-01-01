import { ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, TextInputProps, View } from 'react-native';

// A brick street at dusk: painted doors, brass numbers, and nothing else in colour.
export const color = {
  bg: '#231a1c',
  card: '#32272a',
  line: '#5a484b',
  text: '#f5eee6',
  dim: '#c3b3ae',
  accent: '#e9bd62',
  paint: ['#9b2c34', '#2f6f5a', '#35609c', '#77406a', '#2f7c84', '#a34c26'],
};

const paintFor = (name: string) => color.paint[[...name].reduce((n, c) => (n * 31 + c.charCodeAt(0)) % 9973, 7) % color.paint.length];

/** A client's front door. The number on it is the house number. */
export function Door({ name, address, size = 64 }: { name: string; address: string; size?: number }) {
  const unit = size / 16;
  const panel = { width: unit * 4, borderRadius: unit / 3, backgroundColor: '#ffffff18', borderTopWidth: 1, borderColor: '#00000055' } as const;
  return (
    <View importantForAccessibility="no-hide-descendants" aria-hidden style={{ width: unit * 12, height: size * 1.25, padding: unit * 0.7, paddingBottom: 0, backgroundColor: '#d9cfc0', borderTopLeftRadius: 3, borderTopRightRadius: 3 }}>
      <View style={{ flex: 1, backgroundColor: paintFor(name), alignItems: 'center', justifyContent: 'space-evenly' }}>
        <View style={{ flexDirection: 'row', gap: unit }}>
          <View style={[panel, { height: unit * 6 }]} />
          <View style={[panel, { height: unit * 6 }]} />
        </View>
        <Text style={{ color: color.accent, fontSize: unit * 3.4, lineHeight: unit * 4, fontWeight: '700' }}>{address.match(/\d+/)?.[0]}</Text>
        <View style={{ flexDirection: 'row', gap: unit }}>
          <View style={[panel, { height: unit * 4 }]} />
          <View style={[panel, { height: unit * 4 }]} />
        </View>
        <View style={{ position: 'absolute', right: unit * 0.5, top: '52%', width: unit, height: unit, borderRadius: unit, backgroundColor: color.accent }} />
      </View>
    </View>
  );
}

/** The door code as the keys a carer will press. */
export function Keys({ code }: { code: string }) {
  return (
    <View accessible accessibilityLabel={`Door code ${[...code].join(' ')}`} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {[...code].map((c, i) => (
        <View key={i} style={s.key}><Text style={s.keyText}>{c}</Text></View>
      ))}
    </View>
  );
}

export function Row({ children }: { children: ReactNode }) {
  return <View style={s.row}>{children}</View>;
}

export function Stack({ children }: { children: ReactNode }) {
  return <View style={{ flex: 1, gap: 3 }}>{children}</View>;
}

export function Screen({ children }: { children: ReactNode }) {
  return (
    <ScrollView style={s.screen} contentContainerStyle={s.content}>
      {children}
    </ScrollView>
  );
}

export function Title({ children }: { children: ReactNode }) {
  return <Text accessibilityRole="header" style={s.title}>{children}</Text>;
}

export function Label({ children }: { children: ReactNode }) {
  return <Text style={s.label}>{children}</Text>;
}

export function Strong({ children }: { children: ReactNode }) {
  return <Text style={s.strong}>{children}</Text>;
}

export function Body({ children, quiet }: { children: ReactNode; quiet?: boolean }) {
  return <Text style={[s.body, quiet && { color: color.dim }]}>{children}</Text>;
}

export function Card({ children, onPress }: { children: ReactNode; onPress?: () => void }) {
  if (!onPress) return <View style={s.card}>{children}</View>;
  return (
    <Pressable style={({ pressed }) => [s.card, pressed && { backgroundColor: color.line }]} onPress={onPress} accessibilityRole="button">
      {children}
    </Pressable>
  );
}

export function Button({ title, onPress, quiet }: { title: string; onPress: () => void; quiet?: boolean }) {
  return (
    <Pressable style={({ pressed }) => [s.button, quiet && s.quiet, pressed && { opacity: 0.75 }]} onPress={onPress} accessibilityRole="button">
      <Text style={[s.buttonText, quiet && s.quietText]}>{title}</Text>
    </Pressable>
  );
}

export function Field(props: TextInputProps) {
  return <TextInput placeholderTextColor={color.dim} accessibilityLabel={props.placeholder} autoCapitalize="none" {...props} style={s.field} />;
}

const s = StyleSheet.create({
  screen: { flex: 1, backgroundColor: color.bg },
  content: { padding: 20, gap: 14, maxWidth: 560, width: '100%', alignSelf: 'center' },
  row: { flexDirection: 'row', gap: 16, alignItems: 'center' },
  title: { color: color.text, fontSize: 30, lineHeight: 35, fontWeight: '700' },
  label: { color: color.dim, fontSize: 15, fontWeight: '600' },
  strong: { color: color.text, fontSize: 19, lineHeight: 24, fontWeight: '700' },
  body: { color: color.text, fontSize: 16, lineHeight: 23 },
  card: { backgroundColor: color.card, borderRadius: 10, padding: 14, gap: 10 },
  key: { width: 50, height: 54, borderRadius: 7, backgroundColor: color.bg, borderWidth: 1, borderColor: color.line, alignItems: 'center', justifyContent: 'center' },
  keyText: { color: color.accent, fontSize: 28, lineHeight: 34, fontWeight: '700' },
  button: { backgroundColor: color.accent, borderRadius: 8, minHeight: 50, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  buttonText: { color: color.bg, fontSize: 17, fontWeight: '700' },
  quiet: { backgroundColor: 'transparent', borderColor: color.line, borderWidth: 1 },
  quietText: { color: color.text },
  field: { color: color.text, backgroundColor: color.card, borderColor: color.line, borderWidth: 1, borderRadius: 8, padding: 13, minHeight: 50, fontSize: 16 },
});
