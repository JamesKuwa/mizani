import { Ionicons } from '@expo/vector-icons';
import React, { forwardRef, useState } from 'react';
import { Pressable, TextInput, View, type TextInputProps, type StyleProp, type ViewStyle } from 'react-native';
import { colors, fonts, radii } from '../theme';
import { Txt, type IconName } from './ui';

type Props = TextInputProps & { label: string; icon?: IconName; error?: string | null; secure?: boolean; containerStyle?: StyleProp<ViewStyle> };

export type TextInputRef = React.ComponentRef<typeof TextInput>;
export const Field = forwardRef<TextInputRef, Props>(function Field({ label, icon, error, secure, containerStyle, multiline, ...rest }, ref) {
  const [focus, setFocus] = useState(false);
  const [hidden, setHidden] = useState(true);
  return (
    <View style={containerStyle}>
      <View
        style={{
          backgroundColor: colors.card,
          borderRadius: radii.md,
          borderWidth: 1.5,
          borderColor: error ? colors.danger : focus ? colors.ink : colors.line,
          paddingHorizontal: 16,
          paddingTop: 10,
          paddingBottom: multiline ? 12 : 8,
          minHeight: 62,
          flexDirection: 'row',
          alignItems: multiline ? 'flex-start' : 'center',
          gap: 10,
        }}
      >
        {icon ? <Ionicons name={icon} size={20} color={focus ? colors.ink : colors.muted} /> : null}
        <View style={{ flex: 1 }}>
          <Txt size={12} w="medium" color={colors.muted}>
            {label}
          </Txt>
          <TextInput
            ref={ref}
            placeholderTextColor="#B5B1A6"
            secureTextEntry={secure && hidden}
            onFocus={(e) => {
              setFocus(true);
              rest.onFocus?.(e);
            }}
            onBlur={(e) => {
              setFocus(false);
              rest.onBlur?.(e);
            }}
            multiline={multiline}
            style={{ fontFamily: fonts.medium, fontSize: 16, color: colors.ink, paddingVertical: 4, minHeight: multiline ? 72 : undefined, textAlignVertical: multiline ? 'top' : 'center' }}
            {...rest}
          />
        </View>
        {secure ? (
          <Pressable onPress={() => setHidden((h) => !h)} hitSlop={10} accessibilityLabel={hidden ? 'Show password' : 'Hide password'}>
            <Ionicons name={hidden ? 'eye-outline' : 'eye-off-outline'} size={20} color={colors.muted} />
          </Pressable>
        ) : null}
      </View>
      {error ? (
        <Txt size={13} color={colors.danger} style={{ marginTop: 6, marginLeft: 4 }}>
          {error}
        </Txt>
      ) : null}
    </View>
  );
});

/** Six boxes backed by one hidden input. */
export function CodeInput({ value, onChange, length = 6 }: { value: string; onChange: (v: string) => void; length?: number }) {
  const ref = React.useRef<TextInputRef>(null);
  return (
    <Pressable onPress={() => ref.current?.focus()} style={{ flexDirection: 'row', gap: 8, justifyContent: 'center' }}>
      {Array.from({ length }, (_, i) => {
        const ch = value[i] ?? '';
        const active = i === Math.min(value.length, length - 1);
        return (
          <View key={i} style={{ width: 48, height: 60, borderRadius: 16, backgroundColor: ch ? colors.accent : colors.card, borderWidth: 1.5, borderColor: active ? colors.ink : colors.line, alignItems: 'center', justifyContent: 'center' }}>
            <Txt w="bold" size={24}>
              {ch}
            </Txt>
          </View>
        );
      })}
      <TextInput
        ref={ref}
        value={value}
        onChangeText={(t) => onChange(t.replace(/\D/g, '').slice(0, length))}
        keyboardType="number-pad"
        textContentType="oneTimeCode"
        autoComplete="one-time-code"
        autoFocus
        maxLength={length}
        style={{ position: 'absolute', opacity: 0, width: 1, height: 1 }}
      />
    </Pressable>
  );
}
