import { dayKey, weekdayOf, workoutFor } from '../calendar';

describe('Stage 2.4 · calendar and workout of the day', () => {
  describe('dayKey 04:00 boundary and timezone shifts (R4)', () => {
    it('keeps 03:59 on the previous training day and rolls over at 04:00', () => {
      const at0359Utc = Date.UTC(2026, 11, 28, 3, 59, 59);
      const at0400Utc = Date.UTC(2026, 11, 28, 4, 0, 0);
      const at0130Utc = Date.UTC(2026, 11, 28, 1, 30, 0);

      expect(dayKey(at0359Utc, 0)).toBe('2026-12-27');
      expect(dayKey(at0400Utc, 0)).toBe('2026-12-28');
      expect(dayKey(at0130Utc, 0)).toBe('2026-12-27');
    });

    it('handles year rollover across 04:00 boundary', () => {
      const jan1At0200Utc = Date.UTC(2027, 0, 1, 2, 0, 0);
      expect(dayKey(jan1At0200Utc, 0)).toBe('2026-12-31');
    });

    it('handles a UTC offset change mid-week (e.g. EST -300 to IST +330)', () => {
      // 2026-12-30 06:30 UTC:
      // In EST (UTC-5): 01:30 local -> before 04:00 -> 2026-12-29 (TUE)
      // In IST (UTC+5:30): 12:00 local -> after 04:00 -> 2026-12-30 (WED)
      const instantMs = Date.UTC(2026, 11, 30, 6, 30, 0);
      expect(dayKey(instantMs, -300)).toBe('2026-12-29');
      expect(weekdayOf(dayKey(instantMs, -300))).toBe('TUE');

      expect(dayKey(instantMs, 330)).toBe('2026-12-30');
      expect(weekdayOf(dayKey(instantMs, 330))).toBe('WED');
    });

    it('rejects malformed or impossible calendar dates in weekdayOf', () => {
      expect(() => weekdayOf('2026-13-01')).toThrow(RangeError);
      expect(() => weekdayOf('2026-02-30')).toThrow(RangeError);
      expect(() => weekdayOf('not-a-date')).toThrow(RangeError);
    });
  });

  describe('workoutFor across all weekdays at LV 1, LV 8, and LV 16', () => {
    // Week starting Monday 2026-12-28 through Sunday 2027-01-03
    const week = {
      MON: '2026-12-28',
      TUE: '2026-12-29',
      WED: '2026-12-30',
      THU: '2026-12-31',
      FRI: '2027-01-01',
      SAT: '2027-01-02',
      SUN: '2027-01-03',
    } as const;

    it('returns the right mode and optional warmup flags for every weekday', () => {
      for (const level of [1, 8, 16]) {
        for (const day of ['MON', 'WED', 'FRI'] as const) {
          const plan = workoutFor(week[day], level);
          expect(plan.mode).toBe('main');
          expect(plan.warmup).toHaveLength(3);
          expect(plan.warmup.every((ex) => ex.optional)).toBe(true);
          expect(plan.exercises.every((ex) => !ex.optional)).toBe(true);
        }

        const tue = workoutFor(week.TUE, level);
        expect(tue.mode).toBe('rope');
        expect(tue.warmup).toHaveLength(3);
        expect(tue.ropeOptions.length).toBeGreaterThanOrEqual(1);

        const thu = workoutFor(week.THU, level);
        expect(thu.mode).toBe('ladder');
        expect(thu.warmup).toHaveLength(3);
        expect(thu.exercises).toHaveLength(6);

        const sat = workoutFor(week.SAT, level);
        expect(sat.mode).toBe('rest');
        expect(sat.warmup).toHaveLength(0);
        expect(sat.exercises).toHaveLength(0);

        const sun = workoutFor(week.SUN, level);
        expect(sun.mode).toBe('run');
        expect(sun.warmup).toHaveLength(0);
        expect(sun.sunday).not.toBeNull();
      }
    });

    it('applies Tuesday ceil(sets / 2) half-volume and LV 8 rope options', () => {
      // LV 1: main sets are 3, 3, 3, 3 -> ceil(3/2) = 2 each
      const lv1Tue = workoutFor(week.TUE, 1);
      expect(lv1Tue.ropeOptions).toHaveLength(1);
      expect(lv1Tue.exercises).toHaveLength(5); // 1 rope + 4 half-volume
      expect(lv1Tue.exercises.slice(1).map((ex) => ex.sets)).toEqual([2, 2, 2, 2]);

      // LV 8: two rope options (doubles & singles); main sets 10, 10, 10, 10 -> 5 each
      const lv8Tue = workoutFor(week.TUE, 8);
      expect(lv8Tue.ropeOptions).toHaveLength(2);
      expect(lv8Tue.ropeOptions[0]?.id).toBe('lv8-rope-doubles');
      expect(lv8Tue.ropeOptions[1]?.id).toBe('lv8-rope-singles');
      expect(lv8Tue.exercises.slice(1).map((ex) => ex.sets)).toEqual([5, 5, 5, 5]);

      // LV 16: main sets 3, 4, 3, 5 -> ceil = 2, 2, 2, 3
      const lv16Tue = workoutFor(week.TUE, 16);
      expect(lv16Tue.exercises.slice(1).map((ex) => ex.sets)).toEqual([2, 2, 2, 3]);
    });

    it('substitutes Tier 1 Double Unders with 60 Singles on Thursday ladder', () => {
      const lv1Thu = workoutFor(week.THU, 1);
      const lv1DuRung = lv1Thu.exercises.find((ex) => ex.id === 'ladder-double-unders');
      expect(lv1DuRung?.name).toBe('Singles');
      expect(lv1DuRung?.reps).toBe(60);

      const lv8Thu = workoutFor(week.THU, 8);
      const lv8DuRung = lv8Thu.exercises.find((ex) => ex.id === 'ladder-double-unders');
      expect(lv8DuRung?.name).toBe('Double Unders');
      expect(lv8DuRung?.reps).toBe(20);

      const lv16Thu = workoutFor(week.THU, 16);
      const lv16DuRung = lv16Thu.exercises.find((ex) => ex.id === 'ladder-double-unders');
      expect(lv16DuRung?.name).toBe('Double Unders');
      expect(lv16DuRung?.reps).toBe(20);
    });

    it('swaps schedules cleanly when rest day is moved to Wednesday (R7)', () => {
      const wedPlan = workoutFor(week.WED, 8, 'WED');
      expect(wedPlan.weekday).toBe('WED');
      expect(wedPlan.effectiveWeekday).toBe('SAT');
      expect(wedPlan.mode).toBe('rest');
      expect(wedPlan.warmup).toHaveLength(0);
      expect(wedPlan.exercises).toHaveLength(0);

      const satPlan = workoutFor(week.SAT, 8, 'WED');
      expect(satPlan.weekday).toBe('SAT');
      expect(satPlan.effectiveWeekday).toBe('WED');
      expect(satPlan.mode).toBe('main');
      expect(satPlan.warmup).toHaveLength(3);
      expect(satPlan.exercises).toHaveLength(9); // LV 8 full main matrix

      // Other days remain unchanged
      expect(workoutFor(week.TUE, 8, 'WED').mode).toBe('rope');
      expect(workoutFor(week.THU, 8, 'WED').mode).toBe('ladder');
      expect(workoutFor(week.SUN, 8, 'WED').mode).toBe('run');
    });

    it('is deterministic and returns Sunday run targets per level', () => {
      expect(workoutFor(week.SUN, 1).sunday?.runKm).toBe(2.4);
      expect(workoutFor(week.SUN, 8).sunday?.runKm).toBe(8);
      expect(workoutFor(week.SUN, 16).sunday?.runKm).toBe(21.1);
      expect(workoutFor(week.MON, 8)).toEqual(workoutFor(week.MON, 8));
    });
  });
});
