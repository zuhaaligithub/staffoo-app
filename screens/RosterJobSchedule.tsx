import React, { useState, useMemo, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Modal,
  Platform,
  Keyboard,
  StyleSheet,
} from "react-native";
import DateTimePicker from "@react-native-community/datetimepicker";
import Toast from "react-native-toast-message";
import {
  Clock,
  Calendar,
  Plus,
  Trash2,
  Check,
  ChevronLeft,
  ChevronRight,
} from "lucide-react-native";

// Schedule builder used by the roster "Create Job" modal.
// Same design and behaviour as the schedule section of CreateJobScreen
// (Single Day / Multiple Days -> Individual Dates / Date Range, fast fill,
// time-picker, calendar, calculated hours).

const COLORS = {
  background: "#070B0A",
  surface: "#0F1614",
  card: "#141E1C",
  cardBorder: "rgba(8, 127, 114, 0.22)",

  // Brand Colors
  teal: "#087F72",
  tealDark: "#055950",
  tealGlow: "rgba(8, 127, 114, 0.25)",
  lime: "#A6BE4E",
  limeGlow: "rgba(166, 190, 78, 0.20)",

  // Neutral High Contrast Text
  text: "#FFFFFF",
  textSecondary: "#A3B8B4",
  textMuted: "#607571",

  // Functional Colors
  danger: "#FF5252",
  dangerBg: "rgba(255, 82, 82, 0.12)",
  warning: "#FFB300",
};

const ON_PRIMARY = "#FFFFFF";
const ON_LIME = "#070B0A";
const RAISED_BG = "rgba(255, 255, 255, 0.04)";
const RAISED_BORDER = "rgba(255, 255, 255, 0.10)";

const BRAND_BG = COLORS.background;
const CARD_BG = COLORS.card;
const CHIP_DARK = RAISED_BG;
const ACCENT_TEAL = COLORS.teal;
const ACCENT_LIME = COLORS.lime;
const TEXT_PRIMARY = COLORS.text;
const TEXT_MUTED = COLORS.textSecondary;
const ERROR_RED = COLORS.danger;
const BORDER_COLOR = COLORS.cardBorder;
const MAX_DESCRIPTION_LENGTH = 500;

const CAL_COLUMNS = 7;
const CAL_CELL_WIDTH_PERCENT = 100 / CAL_COLUMNS;

const CAL_ROWS_UNUSED = 0;

export type ScheduleMode = "single" | "range";
export type MultiDayMode = "individual" | "range";

export interface Shift {
  id: string;
  startTime: Date;
  endTime: Date;
  guardsCount: string;
}

export interface DaySchedule {
  date: Date;
  shifts: Shift[];
}

interface PickerTarget {
  mode: "single" | "range" | "master" | "individual";
  dayIndex: number;
  shiftIndex: number;
  field: "startTime" | "endTime";
}

const isSameDay = (a: Date, b: Date) =>
  a &&
  b &&
  a.getFullYear() === b.getFullYear() &&
  a.getMonth() === b.getMonth() &&
  a.getDate() === b.getDate();

const formatDate = (d: Date) => {
  if (!d || isNaN(d.getTime())) return "N/A";
  return d.toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
};

const formatTime = (d: Date) => {
  if (!d || isNaN(d.getTime())) return "00:00";
  return d.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  });
};

const shiftDurationHours = (start: Date, end: Date): number => {
  if (!start || !end || isNaN(start.getTime()) || isNaN(end.getTime()))
    return 0;
  let diff = end.getTime() - start.getTime();
  if (diff < 0) diff += 24 * 60 * 60 * 1000;
  return diff > 0 ? diff / (1000 * 60 * 60) : 0;
};

const datesBetween = (from: Date, to: Date): Date[] => {
  const dates: Date[] = [];
  if (!from || !to || isNaN(from.getTime()) || isNaN(to.getTime()))
    return dates;
  const cur = new Date(from);
  cur.setHours(0, 0, 0, 0);
  const end = new Date(to);
  end.setHours(0, 0, 0, 0);
  let safetyCounter = 0;
  while (cur <= end && safetyCounter < 100) {
    dates.push(new Date(cur));
    cur.setDate(cur.getDate() + 1);
    safetyCounter++;
  }
  return dates;
};

const combineDateAndTime = (anchorDate: Date, timePicker: Date): Date => {
  const anchor =
    anchorDate instanceof Date && !isNaN(anchorDate.getTime())
      ? anchorDate
      : new Date();
  const picker =
    timePicker instanceof Date && !isNaN(timePicker.getTime())
      ? timePicker
      : new Date();

  return new Date(
    anchor.getFullYear(),
    anchor.getMonth(),
    anchor.getDate(),
    picker.getHours(),
    picker.getMinutes(),
    0,
    0,
  );
};

const autoAssignGuards = (startTime: Date, endTime?: Date): string => {
  if (endTime) {
    const hours = shiftDurationHours(startTime, endTime);
    if (hours <= 13) return "1";
    if (hours <= 22) return "2";
    return "3";
  }
  const hour = startTime ? startTime.getHours() : 9;
  if (hour >= 0 && hour < 13) return "1";
  if (hour >= 13 && hour < 22) return "2";
  return "3";
};

const splitShift = (
  start: Date,
  end: Date,
): { startTime: Date; endTime: Date }[] => {
  const totalHours = shiftDurationHours(start, end);
  if (totalHours <= 13) {
    return [{ startTime: new Date(start), endTime: new Date(end) }];
  }

  const exactPresets: Record<number, number[]> = {
    22: [8, 8, 6],
    23: [8, 8, 7],
    24: [8, 8, 8],
  };

  const rounded = Math.round(totalHours);
  let chunks = exactPresets[rounded] || [];

  if (chunks.length === 0) {
    if (totalHours < 22) {
      const half = Math.ceil(totalHours / 2);
      chunks = [half, totalHours - half];
    } else {
      const num = Math.ceil(totalHours / 8);
      const base = Math.floor(totalHours / num);
      const rem = totalHours - base * num;
      chunks = Array.from({ length: num }, (_, i) =>
        i === num - 1 ? base + rem : base,
      );
    }
  }

  const result: { startTime: Date; endTime: Date }[] = [];
  let current = new Date(start);

  for (const hours of chunks) {
    const nextEnd = new Date(current.getTime() + hours * 3600 * 1000);
    result.push({ startTime: new Date(current), endTime: nextEnd });
    current = nextEnd;
  }
  return result;
};

const makeDefaultShift = (anchorDate?: Date): Shift => {
  try {
    const base =
      anchorDate instanceof Date && !isNaN(anchorDate.getTime())
        ? anchorDate
        : new Date();

    const startTime = new Date(
      base.getFullYear(),
      base.getMonth(),
      base.getDate(),
      9,
      0,
      0,
      0,
    );
    const endTime = new Date(
      base.getFullYear(),
      base.getMonth(),
      base.getDate(),
      17,
      0,
      0,
      0,
    );
    const id = `shift-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    return { id, startTime, endTime, guardsCount: "1" };
  } catch (error) {
    const now = new Date();
    return {
      id: `error-${Date.now()}`,
      startTime: now,
      endTime: new Date(now.getTime() + 8 * 60 * 60 * 1000),
      guardsCount: "1",
    };
  }
};

const makeDaySchedule = (date: Date): DaySchedule => ({
  date: date || new Date(),
  shifts: [makeDefaultShift(date)],
});

const safeDate = (v: any): Date => {
  try {
    if (!v) return new Date();
    if (v instanceof Date) return isNaN(v.getTime()) ? new Date() : v;
    const d = new Date(v);
    return isNaN(d.getTime()) ? new Date() : d;
  } catch {
    return new Date();
  }
};

class ScheduleErrorBoundary extends React.Component<
  { onReset: () => void; children: React.ReactNode },
  { hasError: boolean }
> {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error: any) {
    console.error("ScheduleErrorBoundary caught:", error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <View style={styles.errorBoundaryCard}>
          <Text style={styles.errorBoundaryTitle}>
            Schedule layout issue detected. Tap Reset to restore stability.
          </Text>
          <TouchableOpacity
            onPress={() => {
              this.setState({ hasError: false });
              this.props.onReset();
            }}
            style={styles.errorResetButton}
          >
            <Text style={styles.errorResetText}>Reset Schedule</Text>
          </TouchableOpacity>
        </View>
      );
    }
    return this.props.children;
  }
}

export default function RosterScheduleBuilder({
  initialDate,
  onChange,
}: {
  initialDate: Date;
  onChange: (schedules: DaySchedule[]) => void;
}) {
  const init =
    initialDate instanceof Date && !isNaN(initialDate.getTime())
      ? new Date(
          initialDate.getFullYear(),
          initialDate.getMonth(),
          initialDate.getDate(),
        )
      : new Date();
  const canSplitShifts = () => true;

  const [scheduleMode, setScheduleMode] = useState<ScheduleMode>("single");
  const [multiDayMode, setMultiDayMode] = useState<MultiDayMode>("individual");
  const [singleDaySchedule, setSingleDaySchedule] = useState<DaySchedule>(() =>
    makeDaySchedule(init),
  );
  const [rangeFrom, setRangeFrom] = useState<Date>(init);
  const [rangeTo, setRangeTo] = useState<Date>(init);
  const [rangeSchedules, setRangeSchedules] = useState<DaySchedule[]>(() => [
    makeDaySchedule(init),
  ]);
  const [individualDates, setIndividualDates] = useState<Date[]>([]);
  const [individualSchedules, setIndividualSchedules] = useState<DaySchedule[]>(
    [],
  );

  const [masterStartTime, setMasterStartTime] = useState<Date | null>(null);
  const [masterEndTime, setMasterEndTime] = useState<Date | null>(null);
  const [masterGuards, setMasterGuards] = useState<string>("");
  const [applyToAll, setApplyToAll] = useState(false);

  const [pickerVisible, setPickerVisible] = useState(false);
  const [pickerValue, setPickerValue] = useState<Date>(new Date());
  const [pickerTarget, setPickerTarget] = useState<PickerTarget | null>(null);

  const [calendarVisible, setCalendarVisible] = useState(false);
  const [calendarTarget, setCalendarTarget] = useState<
    "single" | "rangeFrom" | "rangeTo" | "individual"
  >("single");
  const [calendarMonth, setCalendarMonth] = useState(init);

  const cleanupPickers = () => {
    Keyboard.dismiss();
    setPickerVisible(false);
    setPickerTarget(null);
    setCalendarVisible(false);
  };

  const resetSchedule = () => {
    cleanupPickers();
    setScheduleMode("single");
    setMultiDayMode("individual");
    setSingleDaySchedule(makeDaySchedule(init));
    setRangeFrom(init);
    setRangeTo(init);
    setRangeSchedules([makeDaySchedule(init)]);
    setIndividualDates([]);
    setIndividualSchedules([]);
  };

  const switchScheduleMode = (mode: ScheduleMode) => {
    cleanupPickers();
    setScheduleMode(mode);
    if (mode === "single") {
      setSingleDaySchedule(makeDaySchedule(init));
    } else {
      if (multiDayMode === "range" && rangeSchedules.length === 0) {
        setRangeSchedules([makeDaySchedule(init)]);
      } else if (
        multiDayMode === "individual" &&
        individualSchedules.length === 0
      ) {
        setIndividualDates([init]);
        setIndividualSchedules([makeDaySchedule(init)]);
      }
    }
  };

  const switchMultiDayMode = (mode: MultiDayMode) => {
    cleanupPickers();
    setMultiDayMode(mode);
    if (mode === "range") {
      setIndividualDates([]);
      setIndividualSchedules([]);
      if (rangeSchedules.length === 0) {
        setRangeFrom(init);
        setRangeTo(init);
        setRangeSchedules([makeDaySchedule(init)]);
      }
    } else if (mode === "individual") {
      setRangeSchedules([]);
      if (individualSchedules.length === 0) {
        setIndividualDates([init]);
        setIndividualSchedules([makeDaySchedule(init)]);
      }
    }
  };

  const openIndividualDatePicker = () => {
    setCalendarTarget("individual");
    setCalendarVisible(true);
  };

  useEffect(() => {
    if (scheduleMode !== "range" || multiDayMode !== "range") return;
    const days = datesBetween(rangeFrom, rangeTo);
    setRangeSchedules((prev) =>
      days.map((date) => {
        const existing = prev.find((p) => isSameDay(p.date, date));
        if (existing) {
          return {
            ...existing,
            date: date,
            shifts: existing.shifts.map((s) => ({
              ...s,
              startTime: combineDateAndTime(date, s.startTime),
              endTime: combineDateAndTime(date, s.endTime),
            })),
          };
        }
        return makeDaySchedule(date);
      }),
    );
  }, [rangeFrom, rangeTo, scheduleMode, multiDayMode]);

  useEffect(() => {
    if (scheduleMode !== "range" || multiDayMode !== "individual") return;
    setIndividualSchedules((prev) =>
      [...individualDates]
        .sort((a, b) => a.getTime() - b.getTime())
        .map((date) => {
          const existing = prev.find((p) => isSameDay(p.date, date));
          if (existing) {
            return {
              ...existing,
              date: date,
              shifts: existing.shifts.map((s) => ({
                ...s,
                startTime: combineDateAndTime(date, s.startTime),
                endTime: combineDateAndTime(date, s.endTime),
              })),
            };
          }
          return makeDaySchedule(date);
        }),
    );
  }, [individualDates, multiDayMode, scheduleMode]);

  const applyMasterToAll = (
    start: Date | null,
    end: Date | null,
    guards: string,
  ) => {
    if (!start || !end) return;

    const buildShifts = (date: Date): Shift[] => {
      const dayStart = combineDateAndTime(date, start);
      let dayEnd = combineDateAndTime(date, end);
      if (dayEnd <= dayStart)
        dayEnd = new Date(dayEnd.getTime() + 24 * 60 * 60 * 1000);
      const hours = shiftDurationHours(dayStart, dayEnd);

      if (canSplitShifts() && hours > 13) {
        const splits = splitShift(dayStart, dayEnd);
        return splits.map((s) => ({
          id: `shift-${Math.random().toString(36).slice(2, 7)}`,
          startTime: new Date(s.startTime),
          endTime: new Date(s.endTime),
          guardsCount: guards || autoAssignGuards(s.startTime, s.endTime),
        }));
      }
      return [
        {
          id: `shift-${Math.random().toString(36).slice(2, 7)}`,
          startTime: dayStart,
          endTime: dayEnd,
          guardsCount: guards || autoAssignGuards(dayStart, dayEnd),
        },
      ];
    };

    if (multiDayMode === "individual") {
      setIndividualSchedules((prev) =>
        prev.map((day) => ({ ...day, shifts: buildShifts(day.date) })),
      );
    } else {
      setRangeSchedules((prev) =>
        prev.map((day) => ({ ...day, shifts: buildShifts(day.date) })),
      );
    }
  };

  const handleApplyToAllToggle = () => {
    const newVal = !applyToAll;
    setApplyToAll(newVal);
    if (newVal) applyMasterToAll(masterStartTime, masterEndTime, masterGuards);
  };

  const onMasterGuardsChange = (val: string) => {
    if (!/^\d*$/.test(val)) return;
    setMasterGuards(val);
    if (applyToAll) applyMasterToAll(masterStartTime, masterEndTime, val);
  };

  const openMasterTimePicker = (field: "startTime" | "endTime") => {
    setPickerValue(
      (field === "startTime" ? masterStartTime : masterEndTime) || new Date(),
    );
    setPickerTarget({ mode: "master", dayIndex: -1, shiftIndex: -1, field });
    setPickerVisible(true);
  };

  const updateSingleShift = (idx: number, field: keyof Shift, value: any) =>
    setSingleDaySchedule((prev) => {
      const shifts = Array.isArray(prev.shifts) ? prev.shifts : [];
      if (!shifts[idx]) return prev;
      return {
        ...prev,
        shifts: shifts.map((s, i) =>
          i === idx ? { ...s, [field]: value } : s,
        ),
      };
    });

  const addSingleShift = () =>
    setSingleDaySchedule((prev) => ({
      ...prev,
      shifts: [...(prev.shifts || []), makeDefaultShift(prev.date)],
    }));

  const removeSingleShift = (idx: number) => {
    cleanupPickers();
    setSingleDaySchedule((prev) => {
      const currentShifts = Array.isArray(prev.shifts) ? [...prev.shifts] : [];
      if (idx < 0 || idx >= currentShifts.length) return prev;
      if (currentShifts.length === 1) {
        const d = makeDefaultShift(prev.date);
        return {
          ...prev,
          shifts: [
            {
              ...currentShifts[0],
              startTime: d.startTime,
              endTime: d.endTime,
              guardsCount: "1",
            },
          ],
        };
      }
      return { ...prev, shifts: currentShifts.filter((_, i) => i !== idx) };
    });
  };

  const removeRangeShift = (di: number, si: number) => {
    cleanupPickers();
    setRangeSchedules((prev) => {
      if (!prev || !prev[di]) return prev;
      const updated = prev.map((day, dayIdx) => {
        if (dayIdx !== di) return day;
        return {
          ...day,
          shifts: day.shifts ? day.shifts.filter((_, i) => i !== si) : [],
        };
      });
      const filtered = updated.filter(
        (day) => day.shifts && day.shifts.length > 0,
      );
      return filtered.length === 0 ? [makeDaySchedule(rangeFrom)] : filtered;
    });
  };

  const removeIndividualShift = (di: number, si: number) => {
    cleanupPickers();
    setIndividualSchedules((prev) => {
      if (!prev || !prev[di]) return prev;
      const updated = prev.map((day, dayIdx) => {
        if (dayIdx !== di) return day;
        return {
          ...day,
          shifts: day.shifts ? day.shifts.filter((_, i) => i !== si) : [],
        };
      });
      const filtered = updated.filter(
        (day) => day.shifts && day.shifts.length > 0,
      );
      if (filtered.length < prev.length)
        setIndividualDates(filtered.map((d) => d.date));
      return filtered;
    });
  };

  const updateRangeShift = (
    di: number,
    si: number,
    field: keyof Shift,
    value: any,
  ) => {
    setApplyToAll(false);
    setRangeSchedules((prev) => {
      const days = [...prev];
      if (!days[di] || !days[di].shifts?.[si]) return prev;
      days[di] = {
        ...days[di],
        shifts: days[di].shifts.map((s, i) =>
          i === si ? { ...s, [field]: value } : s,
        ),
      };
      return days;
    });
  };

  const addRangeShift = (di: number) =>
    setRangeSchedules((prev) => {
      const days = [...prev];
      if (!days[di]) return prev;
      days[di] = {
        ...days[di],
        shifts: [...(days[di].shifts || []), makeDefaultShift(days[di].date)],
      };
      return days;
    });

  const updateIndividualShift = (
    di: number,
    si: number,
    field: keyof Shift,
    value: any,
  ) => {
    setApplyToAll(false);
    setIndividualSchedules((prev) => {
      const days = [...prev];
      if (!days[di] || !days[di].shifts?.[si]) return prev;
      days[di] = {
        ...days[di],
        shifts: days[di].shifts.map((s, i) =>
          i === si ? { ...s, [field]: value } : s,
        ),
      };
      return days;
    });
  };

  const addIndividualShift = (di: number) =>
    setIndividualSchedules((prev) => {
      const days = [...prev];
      if (!days[di]) return prev;
      days[di] = {
        ...days[di],
        shifts: [...(days[di].shifts || []), makeDefaultShift(days[di].date)],
      };
      return days;
    });

  const openTimePicker = (
    mode: "single" | "range" | "individual",
    dayIndex: number,
    shiftIndex: number,
    field: "startTime" | "endTime",
  ) => {
    let currentVal: Date;
    if (mode === "single") {
      currentVal = safeDate(singleDaySchedule.shifts?.[shiftIndex]?.[field]);
    } else if (mode === "individual") {
      currentVal = safeDate(
        individualSchedules[dayIndex]?.shifts?.[shiftIndex]?.[field],
      );
    } else {
      currentVal = safeDate(
        rangeSchedules[dayIndex]?.shifts?.[shiftIndex]?.[field],
      );
    }
    setPickerValue(currentVal);
    setPickerTarget({ mode, dayIndex, shiftIndex, field });
    setPickerVisible(true);
  };

  const applyTimeChange = (selectedDate: Date) => {
    if (!pickerTarget) return;
    const { mode, dayIndex, shiftIndex, field } = pickerTarget;

    if (mode === "master") {
      if (field === "startTime") setMasterStartTime(selectedDate);
      else setMasterEndTime(selectedDate);
      if (applyToAll) {
        applyMasterToAll(
          field === "startTime" ? selectedDate : masterStartTime,
          field === "endTime" ? selectedDate : masterEndTime,
          masterGuards,
        );
      }
      setPickerTarget(null);
      return;
    }

    const isSingle = mode === "single";
    let dayAnchorDate: Date;
    let currentShift: Shift | undefined;

    if (isSingle) {
      dayAnchorDate = safeDate(singleDaySchedule.date);
      currentShift = singleDaySchedule?.shifts?.[shiftIndex];
    } else if (mode === "individual") {
      dayAnchorDate = safeDate(individualSchedules?.[dayIndex]?.date);
      currentShift = individualSchedules?.[dayIndex]?.shifts?.[shiftIndex];
    } else {
      dayAnchorDate = safeDate(rangeSchedules?.[dayIndex]?.date);
      currentShift = rangeSchedules?.[dayIndex]?.shifts?.[shiftIndex];
    }

    if (!currentShift) {
      setPickerTarget(null);
      return;
    }

    let newStart =
      field === "startTime"
        ? combineDateAndTime(dayAnchorDate, selectedDate)
        : combineDateAndTime(dayAnchorDate, currentShift.startTime);

    let newEnd =
      field === "endTime"
        ? combineDateAndTime(dayAnchorDate, selectedDate)
        : combineDateAndTime(dayAnchorDate, currentShift.endTime);

    if (newEnd <= newStart) {
      newEnd = new Date(newEnd.getTime() + 24 * 60 * 60 * 1000);
    }

    const hours = shiftDurationHours(newStart, newEnd);

    if (canSplitShifts() && field === "endTime" && hours > 13) {
      const splits = splitShift(newStart, newEnd);
      const newShifts: Shift[] = splits.map((s) => ({
        id: `shift-${Math.random().toString(36).slice(2, 7)}`,
        startTime: new Date(s.startTime),
        endTime: new Date(s.endTime),
        guardsCount: currentShift?.guardsCount || "1",
      }));

      Toast.show({
        type: "info",
        text1: "Shift Split Automatically",
        text2: `Shift duration (${hours.toFixed(1)}h) split into ${
          splits.length
        } parts.`,
        position: "bottom",
      });

      if (isSingle) {
        const grouped: DaySchedule[] = [];
        newShifts.forEach((shift) => {
          const d = new Date(
            shift.startTime.getFullYear(),
            shift.startTime.getMonth(),
            shift.startTime.getDate(),
          );
          let bucket = grouped.find((ds) => isSameDay(ds.date, d));
          if (!bucket) {
            bucket = { date: d, shifts: [] };
            grouped.push(bucket);
          }
          bucket.shifts.push(shift);
        });

        if (grouped.length > 1) {
          setScheduleMode("range");
          setMultiDayMode("individual");
          setIndividualDates(grouped.map((g) => g.date));
          setIndividualSchedules(grouped);
        } else {
          setSingleDaySchedule(
            grouped[0] || { date: dayAnchorDate, shifts: [] },
          );
        }
      } else {
        const setFn =
          mode === "individual" ? setIndividualSchedules : setRangeSchedules;
        setFn((prev: DaySchedule[]) => {
          if (!prev || !prev[dayIndex]) return prev;
          const newList: DaySchedule[] = prev.map((item) => ({
            ...item,
            date: new Date(item.date),
            shifts: item.shifts.map((s) => ({ ...s })),
          }));

          newList[dayIndex] = {
            ...newList[dayIndex],
            shifts: newList[dayIndex].shifts.filter((_, i) => i !== shiftIndex),
          };

          newShifts.forEach((shift) => {
            const shiftDay = new Date(
              shift.startTime.getFullYear(),
              shift.startTime.getMonth(),
              shift.startTime.getDate(),
            );
            const existingIdx = newList.findIndex((d) =>
              isSameDay(d.date, shiftDay),
            );
            if (existingIdx !== -1) {
              newList[existingIdx] = {
                ...newList[existingIdx],
                shifts: [...newList[existingIdx].shifts, shift],
              };
            } else {
              newList.push({ date: shiftDay, shifts: [shift] });
            }
          });

          return newList
            .filter((day) => day.shifts.length > 0)
            .sort((a, b) => a.date.getTime() - b.date.getTime());
        });
      }

      setPickerTarget(null);
      return;
    }

    const updateValue = field === "startTime" ? newStart : newEnd;
    if (isSingle) {
      updateSingleShift(shiftIndex, field, updateValue);
    } else if (mode === "individual") {
      updateIndividualShift(dayIndex, shiftIndex, field, updateValue);
    } else {
      updateRangeShift(dayIndex, shiftIndex, field, updateValue);
    }
    setPickerTarget(null);
  };

  const onTimePickerChange = (_: any, selectedDate?: Date) => {
    if (!selectedDate) {
      if (Platform.OS === "android") setPickerTarget(null);
      return;
    }
    setPickerValue(selectedDate);
    if (Platform.OS === "android") {
      setPickerVisible(false);
      applyTimeChange(selectedDate);
    }
  };

  const buildCalendarDays = (month: Date): (Date | null)[] => {
    const year = month.getFullYear();
    const m = month.getMonth();
    const first = new Date(year, m, 1);
    const last = new Date(year, m + 1, 0);
    const days: (Date | null)[] = [];
    for (let i = 0; i < first.getDay(); i++) days.push(null);
    for (let d = 1; d <= last.getDate(); d++) days.push(new Date(year, m, d));
    return days;
  };

  const calendarDays = useMemo(
    () => buildCalendarDays(calendarMonth),
    [calendarMonth],
  );

  const isDaySelected = (d: Date) => {
    if (calendarTarget === "single")
      return isSameDay(d, singleDaySchedule.date);
    if (calendarTarget === "rangeFrom") return isSameDay(d, rangeFrom);
    if (calendarTarget === "rangeTo") return isSameDay(d, rangeTo);
    if (calendarTarget === "individual")
      return individualDates.some((date) => isSameDay(date, d));
    return false;
  };

  const isDayInRange = (d: Date) => {
    if (calendarTarget !== "rangeFrom" && calendarTarget !== "rangeTo")
      return false;
    const from = new Date(
      rangeFrom.getFullYear(),
      rangeFrom.getMonth(),
      rangeFrom.getDate(),
    );
    const to = new Date(
      rangeTo.getFullYear(),
      rangeTo.getMonth(),
      rangeTo.getDate(),
    );
    const current = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    return current >= from && current <= to;
  };

  const onCalendarDayPress = (d: Date) => {
    const isPast = d < new Date(new Date().setHours(0, 0, 0, 0));
    if (isPast) return;

    const cleanDate = new Date(
      d.getFullYear(),
      d.getMonth(),
      d.getDate(),
      0,
      0,
      0,
      0,
    );

    if (calendarTarget === "single") {
      setSingleDaySchedule(makeDaySchedule(cleanDate));
    } else if (calendarTarget === "rangeFrom") {
      setRangeFrom(cleanDate);
      if (cleanDate > rangeTo) setRangeTo(cleanDate);
    } else if (calendarTarget === "rangeTo") {
      setRangeTo(cleanDate);
      if (cleanDate < rangeFrom) setRangeFrom(cleanDate);
    } else if (calendarTarget === "individual") {
      setIndividualDates((prev) => {
        const exists = prev.find((p) => isSameDay(p, cleanDate));
        return exists
          ? prev.filter((p) => !isSameDay(p, cleanDate))
          : [...prev, cleanDate].sort((a, b) => a.getTime() - b.getTime());
      });
    }

    if (calendarTarget !== "individual") {
      setCalendarVisible(false);
    }
  };

  const totalManHours = useMemo(() => {
    const schedules =
      scheduleMode === "single"
        ? [singleDaySchedule]
        : multiDayMode === "individual"
        ? individualSchedules
        : rangeSchedules;
    return schedules.reduce(
      (total, day) =>
        total +
        (day?.shifts && Array.isArray(day.shifts) ? day.shifts : []).reduce(
          (dTotal, shift) => {
            const h = shiftDurationHours(
              safeDate(shift.startTime),
              safeDate(shift.endTime),
            );
            const g = Math.max(
              1,
              parseInt(String(shift.guardsCount || "1"), 10),
            );
            return dTotal + h * g;
          },
          0,
        ),
      0,
    );
  }, [
    scheduleMode,
    multiDayMode,
    singleDaySchedule,
    rangeSchedules,
    individualSchedules,
  ]);

  const formatManHoursLabel = (hours: number): string => {
    if (!hours || hours <= 0) return "0h";
    const totalMinutes = Math.round(hours * 60);
    const h = Math.floor(totalMinutes / 60);
    const m = totalMinutes % 60;
    if (h === 0) return `${m} min`;
    if (m === 0) return `${h} hrs`;
    return `${h} hrs ${m} mins`;
  };

  const renderShiftRow = (
    shift: Shift,
    sIdx: number,
    dayIdx: number,
    mode: "single" | "range" | "individual",
  ) => {
    if (!shift) return null;
    return (
      <View key={shift.id || `shift-${sIdx}`} style={styles.shiftCardRow}>
        <TouchableOpacity
          style={styles.timePickerButton}
          onPress={() => openTimePicker(mode, dayIdx, sIdx, "startTime")}
        >
          <Clock size={15} color={ACCENT_TEAL} />
          <Text style={styles.timePickerText}>
            {formatTime(shift.startTime)}
          </Text>
        </TouchableOpacity>

        <Text style={styles.timeSeparatorText}>→</Text>

        <TouchableOpacity
          style={styles.timePickerButton}
          onPress={() => openTimePicker(mode, dayIdx, sIdx, "endTime")}
        >
          <Clock size={15} color={ACCENT_TEAL} />
          <Text style={styles.timePickerText}>{formatTime(shift.endTime)}</Text>
        </TouchableOpacity>

        <View style={styles.guardsInputWrapper}>
          <TextInput
            style={styles.guardsInput}
            keyboardType="number-pad"
            value={shift.guardsCount || "1"}
            onChangeText={(val) => {
              if (!/^\d*$/.test(val)) return;
              if (mode === "single")
                updateSingleShift(sIdx, "guardsCount", val);
              else if (mode === "individual")
                updateIndividualShift(dayIdx, sIdx, "guardsCount", val);
              else updateRangeShift(dayIdx, sIdx, "guardsCount", val);
            }}
            placeholder="1"
            placeholderTextColor={TEXT_MUTED}
          />
        </View>

        <TouchableOpacity
          onPress={() => {
            if (mode === "single") removeSingleShift(sIdx);
            else if (mode === "individual") removeIndividualShift(dayIdx, sIdx);
            else removeRangeShift(dayIdx, sIdx);
          }}
          style={styles.removeShiftButton}
        >
          <Trash2 size={16} color={ERROR_RED} />
        </TouchableOpacity>
      </View>
    );
  };

  // hand the active schedule to the parent form
  useEffect(() => {
    const active =
      scheduleMode === "single"
        ? [singleDaySchedule]
        : multiDayMode === "individual"
        ? individualSchedules
        : rangeSchedules;
    onChange(active);
  }, [
    scheduleMode,
    multiDayMode,
    singleDaySchedule,
    individualSchedules,
    rangeSchedules,
  ]);

  return (
    <>
      {/* Shift Schedule Card */}
      <ScheduleErrorBoundary onReset={resetSchedule}>
        <View style={styles.sectionCard}>
          <View style={styles.sectionCardHeader}>
            <Clock size={18} color={ACCENT_TEAL} />
            <Text style={styles.sectionTitle}>Shift Timing</Text>
          </View>

          <View style={styles.modeTabsRow}>
            <TouchableOpacity
              style={[
                styles.modeTabButton,
                scheduleMode === "single" && styles.modeTabActive,
              ]}
              onPress={() => switchScheduleMode("single")}
            >
              <Text
                style={[
                  styles.modeTabTxt,
                  scheduleMode === "single" && styles.modeTabTxtActive,
                ]}
              >
                Single Day
              </Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[
                styles.modeTabButton,
                scheduleMode === "range" && styles.modeTabActive,
              ]}
              onPress={() => switchScheduleMode("range")}
            >
              <Text
                style={[
                  styles.modeTabTxt,
                  scheduleMode === "range" && styles.modeTabTxtActive,
                ]}
              >
                Multiple Days
              </Text>
            </TouchableOpacity>
          </View>

          {scheduleMode === "single" ? (
            <View>
              <TouchableOpacity
                style={styles.calendarTriggerBtn}
                onPress={() => {
                  setCalendarTarget("single");
                  setCalendarVisible(true);
                }}
              >
                <Calendar
                  size={18}
                  color={ACCENT_TEAL}
                  style={{ marginRight: 8 }}
                />
                <Text
                  style={{
                    color: COLORS.text,
                    fontSize: 13,
                    fontWeight: "600",
                  }}
                >
                  Date: {formatDate(singleDaySchedule.date)}
                </Text>
              </TouchableOpacity>

              <View style={styles.shiftHeaderRow}>
                <Text style={[styles.shiftHeaderTxt, { flex: 2.2 }]}>
                  Time Range
                </Text>
                <Text
                  style={[
                    styles.shiftHeaderTxt,
                    { width: 55, textAlign: "center" },
                  ]}
                >
                  Guards
                </Text>
                <View style={{ width: 32 }} />
              </View>

              {singleDaySchedule.shifts?.map((shift, sIdx) =>
                renderShiftRow(shift, sIdx, 0, "single"),
              )}

              <TouchableOpacity
                style={styles.addShiftRowBtn}
                onPress={addSingleShift}
              >
                <Plus size={16} color={ACCENT_LIME} />
                <Text style={styles.addShiftText}>Add Shift</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View>
              <View style={styles.modeTabsRow}>
                <TouchableOpacity
                  style={[
                    styles.modeTabButton,
                    multiDayMode === "individual" && styles.modeTabActive,
                  ]}
                  onPress={() => switchMultiDayMode("individual")}
                >
                  <Text
                    style={[
                      styles.modeTabTxt,
                      multiDayMode === "individual" && styles.modeTabTxtActive,
                    ]}
                  >
                    Individual Dates
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[
                    styles.modeTabButton,
                    multiDayMode === "range" && styles.modeTabActive,
                  ]}
                  onPress={() => switchMultiDayMode("range")}
                >
                  <Text
                    style={[
                      styles.modeTabTxt,
                      multiDayMode === "range" && styles.modeTabTxtActive,
                    ]}
                  >
                    Date Range
                  </Text>
                </TouchableOpacity>
              </View>

              {multiDayMode === "range" ? (
                <View
                  style={{
                    flexDirection: "row",
                    gap: 10,
                    marginBottom: 12,
                  }}
                >
                  <TouchableOpacity
                    style={[styles.calendarTriggerBtn, { flex: 1 }]}
                    onPress={() => {
                      setCalendarTarget("rangeFrom");
                      setCalendarVisible(true);
                    }}
                  >
                    <Calendar size={16} color={ACCENT_TEAL} />
                    <Text
                      style={{
                        color: COLORS.text,
                        fontSize: 12,
                        fontWeight: "600",
                      }}
                    >
                      From: {formatDate(rangeFrom)}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.calendarTriggerBtn, { flex: 1 }]}
                    onPress={() => {
                      setCalendarTarget("rangeTo");
                      setCalendarVisible(true);
                    }}
                  >
                    <Calendar size={16} color={ACCENT_TEAL} />
                    <Text
                      style={{
                        color: COLORS.text,
                        fontSize: 12,
                        fontWeight: "600",
                      }}
                    >
                      To: {formatDate(rangeTo)}
                    </Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <TouchableOpacity
                  style={[styles.calendarTriggerBtn, { marginBottom: 14 }]}
                  onPress={openIndividualDatePicker}
                >
                  <Plus size={16} color={ACCENT_LIME} />
                  <Text
                    style={{
                      color: COLORS.text,
                      fontSize: 12,
                      marginLeft: 6,
                      fontWeight: "600",
                    }}
                  >
                    Click Dates To Select / Deselect
                  </Text>
                </TouchableOpacity>
              )}

              <View style={styles.masterConfigContainer}>
                <Text style={styles.masterConfigTitle}>
                  FAST FILL: AUTOMATICALLY APPLIES TO ALL DATES
                </Text>

                <View style={styles.masterRow}>
                  <TouchableOpacity
                    style={styles.checkboxRow}
                    onPress={handleApplyToAllToggle}
                  >
                    <View
                      style={[
                        styles.checkboxBox,
                        applyToAll && styles.checkboxChecked,
                      ]}
                    >
                      {applyToAll && <Check size={12} color={ON_LIME} />}
                    </View>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.timePickerButtonFlex}
                    onPress={() => openMasterTimePicker("startTime")}
                  >
                    <Text style={{ color: COLORS.text, fontSize: 12 }}>
                      {masterStartTime ? formatTime(masterStartTime) : "Start"}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.timePickerButtonFlex}
                    onPress={() => openMasterTimePicker("endTime")}
                  >
                    <Text style={{ color: COLORS.text, fontSize: 12 }}>
                      {masterEndTime ? formatTime(masterEndTime) : "End"}
                    </Text>
                  </TouchableOpacity>

                  <TextInput
                    style={styles.masterGuardsInputFlex}
                    placeholder="Guards"
                    placeholderTextColor={TEXT_MUTED}
                    keyboardType="number-pad"
                    value={masterGuards}
                    onChangeText={onMasterGuardsChange}
                  />
                </View>
              </View>

              {(multiDayMode === "individual"
                ? individualSchedules
                : rangeSchedules
              ).map((day, dIdx) => (
                <View
                  key={`day-${dIdx}-${day.date.getTime()}`}
                  style={styles.dayGroupContainer}
                >
                  <Text style={styles.dayGroupHeading}>
                    {formatDate(day.date)}
                  </Text>
                  {day.shifts?.map((shift, sIdx) =>
                    renderShiftRow(shift, sIdx, dIdx, multiDayMode),
                  )}
                  <TouchableOpacity
                    style={styles.addShiftRowBtn}
                    onPress={() =>
                      multiDayMode === "individual"
                        ? addIndividualShift(dIdx)
                        : addRangeShift(dIdx)
                    }
                  >
                    <Plus size={14} color={ACCENT_LIME} />
                    <Text style={styles.addShiftText}>Add Shift</Text>
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          )}
        </View>
      </ScheduleErrorBoundary>

      {/* Hours Summary Badge Card */}
      <View style={styles.calculatedcard}>
        <View style={styles.quotationSummaryCard}>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
            }}
          >
            <Text
              style={{ color: TEXT_MUTED, fontSize: 13, fontWeight: "600" }}
            >
              Calculated Hours
            </Text>
            <View style={styles.hoursBadge}>
              <Text style={styles.hoursBadgeText}>
                {formatManHoursLabel(totalManHours)}
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* Time Picker Modal */}
      {pickerVisible && Platform.OS === "ios" && (
        <Modal
          transparent={true}
          animationType="slide"
          visible={pickerVisible}
          onRequestClose={() => setPickerVisible(false)}
        >
          <TouchableOpacity
            style={styles.modalBackgroundOverlay}
            activeOpacity={1}
            onPress={() => setPickerVisible(false)}
          >
            <View
              style={[
                styles.bottomSheetContent,
                { backgroundColor: CARD_BG, paddingBottom: 30 },
              ]}
              onStartShouldSetResponder={() => true}
            >
              <Text style={styles.modalTitleHeader}>Select Shift Time</Text>

              <DateTimePicker
                mode="time"
                is24Hour={true}
                display="spinner"
                value={pickerValue}
                onChange={onTimePickerChange}
                textColor={COLORS.text}
                style={{ height: 180 }}
              />

              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  gap: 12,
                  marginTop: 15,
                }}
              >
                <TouchableOpacity
                  onPress={() => {
                    setPickerVisible(false);
                    setPickerTarget(null);
                  }}
                  style={styles.cancelModalButton}
                >
                  <Text style={{ color: COLORS.text, fontWeight: "600" }}>
                    Cancel
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  onPress={() => {
                    applyTimeChange(pickerValue);
                    setPickerVisible(false);
                  }}
                  style={styles.confirmModalButton}
                >
                  <Text style={{ color: ON_PRIMARY, fontWeight: "700" }}>
                    Confirm
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          </TouchableOpacity>
        </Modal>
      )}

      {/* Android DateTimePicker Inline */}
      {pickerVisible && Platform.OS === "android" && (
        <DateTimePicker
          mode="time"
          is24Hour={true}
          display="default"
          value={pickerValue}
          onChange={onTimePickerChange}
        />
      )}

      {/* Calendar Selection Modal */}
      <Modal
        visible={calendarVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCalendarVisible(false)}
      >
        <View style={styles.modalBackgroundOverlay}>
          <View style={styles.calendarModalContent}>
            <View style={styles.calNavRow}>
              <TouchableOpacity
                onPress={() =>
                  setCalendarMonth(
                    new Date(
                      calendarMonth.getFullYear(),
                      calendarMonth.getMonth() - 1,
                      1,
                    ),
                  )
                }
              >
                <ChevronLeft size={20} color={COLORS.text} />
              </TouchableOpacity>
              <Text style={styles.calendarMonthHeadingText}>
                {calendarMonth.toLocaleString("default", {
                  month: "long",
                  year: "numeric",
                })}
              </Text>
              <TouchableOpacity
                onPress={() =>
                  setCalendarMonth(
                    new Date(
                      calendarMonth.getFullYear(),
                      calendarMonth.getMonth() + 1,
                      1,
                    ),
                  )
                }
              >
                <ChevronRight size={20} color={COLORS.text} />
              </TouchableOpacity>
            </View>

            <View style={styles.calWeekRow}>
              {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((w) => (
                <Text key={w} style={styles.calWeekDay}>
                  {w}
                </Text>
              ))}
            </View>

            <View style={styles.daysMatrixGrid}>
              {calendarDays.map((day, idx) => {
                if (!day)
                  return (
                    <View key={`empty-${idx}`} style={styles.emptyGridCell} />
                  );
                const isSelected = isDaySelected(day);
                const inRange = isDayInRange(day);
                const isHighlighted = isSelected || inRange;
                const isPast = day < new Date(new Date().setHours(0, 0, 0, 0));
                return (
                  <TouchableOpacity
                    key={`day-${idx}`}
                    style={[
                      styles.calendarDayCell,
                      isHighlighted && styles.dayCellSelected,
                      isPast && styles.dayCellDisabled,
                    ]}
                    onPress={() => !isPast && onCalendarDayPress(day)}
                    disabled={isPast}
                  >
                    <Text
                      style={[
                        styles.dayCellText,
                        isHighlighted && styles.dayCellTextSelected,
                        isPast && styles.dayCellTextDisabled,
                      ]}
                    >
                      {day.getDate()}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TouchableOpacity
              style={{ marginTop: 20, alignSelf: "flex-end" }}
              onPress={() => setCalendarVisible(false)}
            >
              <Text style={styles.closeModalTextLink}>Done</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  sectionCard: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 16,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.22,
    shadowRadius: 12,
    elevation: 4,
  },
  sectionCardHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 8,
  },
  sectionTitle: {
    color: COLORS.text,
    fontSize: 14,
    fontWeight: "800",
  },
  modeTabsRow: {
    flexDirection: "row",
    backgroundColor: RAISED_BG,
    borderRadius: 10,
    padding: 3,
    marginBottom: 10,
  },
  modeTabButton: {
    flex: 1,
    paddingVertical: 8,
    alignItems: "center",
    borderRadius: 8,
  },
  modeTabActive: {
    backgroundColor: ACCENT_TEAL,
  },
  modeTabTxt: {
    color: TEXT_MUTED,
    fontSize: 12,
    fontWeight: "600",
  },
  modeTabTxtActive: {
    color: ON_PRIMARY,
    fontWeight: "800",
  },
  calendarTriggerBtn: {
    height: 42,
    backgroundColor: CHIP_DARK,
    borderRadius: 10,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    borderWidth: 1,
    borderColor: RAISED_BORDER,
  },
  shiftHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 12,
    paddingHorizontal: 2,
  },
  shiftHeaderTxt: {
    color: TEXT_MUTED,
    fontSize: 11,
    fontWeight: "700",
    textTransform: "uppercase",
    letterSpacing: 0.5,
  },
  shiftCardRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: CHIP_DARK,
    borderRadius: 10,
    padding: 8,
    marginTop: 8,
    borderWidth: 1,
    borderColor: RAISED_BORDER,
  },
  timePickerButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: COLORS.surface,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  timeSeparatorText: {
    color: ACCENT_LIME,
    fontSize: 14,
    fontWeight: "700",
  },
  timePickerText: {
    color: COLORS.text,
    fontSize: 13,
    fontWeight: "700",
  },
  guardsInputWrapper: {
    width: 48,
    height: 34,
    backgroundColor: COLORS.surface,
    borderRadius: 8,
    overflow: "hidden",
  },
  guardsInput: {
    flex: 1,
    color: COLORS.text,
    textAlign: "center",
    fontSize: 13,
    fontWeight: "700",
    padding: 0,
  },
  removeShiftButton: {
    padding: 6,
  },
  addShiftRowBtn: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 10,
    paddingVertical: 6,
    gap: 4,
  },
  addShiftText: {
    color: ACCENT_LIME,
    fontSize: 13,
    fontWeight: "700",
  },
  masterConfigContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: RAISED_BORDER,
  },
  masterConfigTitle: {
    color: ACCENT_LIME,
    fontSize: 10,
    fontWeight: "800",
    marginBottom: 8,
    letterSpacing: 0.5,
  },
  masterRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  checkboxRow: {
    width: 36,
    height: 36,
    justifyContent: "center",
    alignItems: "center",
  },
  checkboxBox: {
    width: 20,
    height: 20,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: TEXT_MUTED,
    justifyContent: "center",
    alignItems: "center",
  },
  checkboxChecked: {
    backgroundColor: ACCENT_LIME,
    borderColor: ACCENT_LIME,
  },
  timePickerButtonFlex: {
    flex: 1,
    height: 36,
    backgroundColor: CHIP_DARK,
    borderRadius: 8,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderColor: RAISED_BORDER,
  },
  masterGuardsInputFlex: {
    width: 60,
    height: 36,
    backgroundColor: CHIP_DARK,
    borderRadius: 8,
    color: COLORS.text,
    textAlign: "center",
    fontSize: 12,
    fontWeight: "700",
    borderWidth: 1,
    borderColor: RAISED_BORDER,
  },
  dayGroupContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 10,
    marginTop: 10,
    borderWidth: 1,
    borderColor: RAISED_BORDER,
  },
  dayGroupHeading: {
    color: ACCENT_TEAL,
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 4,
  },
  calculatedcard: {
    backgroundColor: COLORS.card,
    borderRadius: 16,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
  },
  quotationSummaryCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: RAISED_BORDER,
  },
  hoursBadge: {
    backgroundColor: "rgba(166, 190, 78, 0.15)",
    paddingVertical: 4,
    paddingHorizontal: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "rgba(166, 190, 78, 0.30)",
  },
  hoursBadgeText: {
    color: ACCENT_LIME,
    fontWeight: "800",
    fontSize: 13,
  },
  errorBoundaryCard: {
    padding: 16,
    backgroundColor: CARD_BG,
    borderRadius: 14,
    marginVertical: 12,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
  },
  errorBoundaryTitle: {
    color: COLORS.danger,
    fontWeight: "700",
    marginBottom: 12,
    fontSize: 13,
  },
  errorResetButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: ACCENT_TEAL,
    alignSelf: "flex-start",
  },
  errorResetText: {
    color: ON_PRIMARY,
    fontWeight: "700",
    fontSize: 13,
  },
  bottomSheetContent: {
    backgroundColor: CARD_BG,
    maxHeight: "75%",
    borderRadius: 20,
    padding: 18,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
  },
  modalTitleHeader: {
    color: COLORS.text,
    fontSize: 16,
    fontWeight: "800",
    marginBottom: 12,
  },
  cancelModalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: RAISED_BG,
    alignItems: "center",
  },
  confirmModalButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    backgroundColor: ACCENT_TEAL,
    alignItems: "center",
  },
  modalBackgroundOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.8)",
    justifyContent: "center",
    padding: 20,
  },
  calendarModalContent: {
    backgroundColor: CARD_BG,
    borderRadius: 20,
    padding: 20,
    borderWidth: 1,
    borderColor: BORDER_COLOR,
  },
  calNavRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 14,
  },
  calendarMonthHeadingText: {
    color: COLORS.text,
    fontSize: 15,
    fontWeight: "800",
  },
  calWeekRow: {
    flexDirection: "row",
    marginBottom: 8,
  },
  calWeekDay: {
    flex: 1,
    textAlign: "center",
    fontSize: 12,
    color: TEXT_MUTED,
    fontWeight: "700",
  },
  daysMatrixGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
  },
  emptyGridCell: {
    width: `${CAL_CELL_WIDTH_PERCENT}%`,
    height: 36,
  },
  calendarDayCell: {
    width: `${CAL_CELL_WIDTH_PERCENT}%`,
    height: 36,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  dayCellSelected: {
    backgroundColor: ACCENT_TEAL,
    borderRadius: 8,
  },
  dayCellDisabled: {
    opacity: 0.25,
  },
  dayCellText: {
    color: COLORS.text,
    fontSize: 13,
  },
  dayCellTextSelected: {
    color: "#FFFFFF",
    fontWeight: "800",
  },
  dayCellTextDisabled: {
    color: COLORS.textMuted,
  },
  closeModalTextLink: {
    color: ACCENT_LIME,
    fontSize: 14,
    fontWeight: "800",
  },
});
