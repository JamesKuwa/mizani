import React, { memo, useMemo } from 'react';
import { Pressable, View } from 'react-native';
import { MONTHS, nairobiToday, parseDay } from '../lib/format';
import { colors } from '../theme';
import { haptic, Txt } from './ui';

/**
 * Month-by-month calendar from the Kaa app. Mizani passes are for one visit date, so this picks a
 * single day; days are enabled only when the pass has seats left on them (pass_inventory).
 * Dates are Nairobi calendar days (YYYY-MM-DD).
 */
const pad = (n: number) => `${n}`.padStart(2, '0');
const dayStr = (y: number, m: number, d: number) => `${y}-${pad(m + 1)}-${pad(d)}`;

const Month = memo(function Month({ year, month, value, available, left, onPick, cell }: { year: number; month: number; value: string | null; available: Set<string>; left: Map<string, number>; onPick: (d: string) => void; cell: number }) {
  const lead = (new Date(Date.UTC(year, month, 1)).getUTCDay() + 6) % 7; // Monday-first
  const days = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const cells: (string | null)[] = [...Array(lead).fill(null), ...Array.from({ length: days }, (_, i) => dayStr(year, month, i + 1))];
  while (cells.length % 7) cells.push(null);
  return (
    <View style={{ marginBottom: 18 }}>
      <Txt w="semibold" size={16} style={{ marginBottom: 8, marginLeft: 4 }}>
        {MONTHS[month]} {year}
      </Txt>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap' }}>
        {cells.map((d, i) => {
          if (!d) return <View key={i} style={{ width: cell, height: cell }} />;
          const on = available.has(d);
          const sel = d === value;
          const few = (left.get(d) ?? 99) <= 3;
          return (
            <Pressable
              key={i}
              disabled={!on}
              accessibilityRole="button"
              accessibilityState={{ selected: sel, disabled: !on }}
              accessibilityLabel={`${parseDay(d).getUTCDate()} ${MONTHS[month]}${on ? '' : ', unavailable'}`}
              onPress={() => {
                haptic.select();
                onPick(d);
              }}
              style={{ width: cell, height: cell, alignItems: 'center', justifyContent: 'center' }}
            >
              <View style={{ width: cell - 8, height: cell - 8, borderRadius: cell, alignItems: 'center', justifyContent: 'center', backgroundColor: sel ? colors.ink : on ? colors.blushSoft : 'transparent' }}>
                <Txt w={sel ? 'bold' : 'medium'} size={15} color={sel ? colors.accent : on ? colors.ink : '#CBBFAF'}>
                  {parseDay(d).getUTCDate()}
                </Txt>
              </View>
              {on && few && !sel ? <View style={{ position: 'absolute', bottom: 5, width: 5, height: 5, borderRadius: 3, backgroundColor: colors.primary }} /> : null}
            </Pressable>
          );
        })}
      </View>
    </View>
  );
});

export function DateCalendar({ value, onChange, days, width }: { value: string | null; onChange: (d: string) => void; days: { visit_date: string; left: number }[]; width: number }) {
  const cell = Math.floor(width / 7);
  const available = useMemo(() => new Set(days.map((d) => d.visit_date)), [days]);
  const left = useMemo(() => new Map(days.map((d) => [d.visit_date, d.left])), [days]);
  const list = useMemo(() => {
    const start = parseDay(nairobiToday());
    const last = days.length ? parseDay(days[days.length - 1]!.visit_date) : start;
    const count = Math.max(1, (last.getUTCFullYear() - start.getUTCFullYear()) * 12 + last.getUTCMonth() - start.getUTCMonth() + 1);
    return Array.from({ length: Math.min(count, 6) }, (_, i) => {
      const d = new Date(Date.UTC(start.getUTCFullYear(), start.getUTCMonth() + i, 1));
      return { y: d.getUTCFullYear(), m: d.getUTCMonth() };
    });
  }, [days]);
  return (
    <View style={{ width: cell * 7, alignSelf: 'center' }}>
      <View style={{ flexDirection: 'row', marginBottom: 6 }}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <Txt key={i} size={12} w="semibold" color={colors.muted} style={{ width: cell, textAlign: 'center' }}>
            {d}
          </Txt>
        ))}
      </View>
      {list.map((x) => (
        <Month key={`${x.y}-${x.m}`} year={x.y} month={x.m} value={value} available={available} left={left} onPick={onChange} cell={cell} />
      ))}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: 4 }}>
        <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary }} />
        <Txt size={12} color={colors.muted}>
          3 or fewer left
        </Txt>
      </View>
    </View>
  );
}
