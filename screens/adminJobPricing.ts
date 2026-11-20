import axios from "axios";
import { BASE_URL, getAuthToken } from "../services/authApi";

// Same calculation as ReviewConfirmScreen ("full" payment plan), used only
// when an admin posts a job directly from the Create Job page.

interface RateSlot {
  day: number;
  night: number;
}
interface RatesConfig {
  charge: Record<string, RateSlot>;
}

const getDayType = (d: Date): string => {
  const day = d.getDay();
  if (day === 0) return "sun";
  if (day === 6) return "sat";
  return "weekday";
};

const getSlot = (hour: number): "day" | "night" =>
  hour >= 6 && hour < 18 ? "day" : "night";

const nextBoundary = (t: Date): Date => {
  const h = t.getHours();
  const n = new Date(t);
  n.setSeconds(0, 0);
  if (h < 6) {
    n.setHours(6, 0, 0, 0);
  } else if (h < 18) {
    n.setHours(18, 0, 0, 0);
  } else {
    n.setDate(n.getDate() + 1);
    n.setHours(0, 0, 0, 0);
  }
  return n;
};

const toDate = (v: any): Date => {
  const d = v instanceof Date ? new Date(v) : new Date(v);
  return isNaN(d.getTime()) ? new Date() : d;
};

const calcChargeTotal = (shifts: any[], r: RatesConfig): number => {
  const hMap = new Map<string, number>();
  const order: string[] = [];

  shifts.forEach((shift) => {
    const guards = Math.max(1, Number(shift.guardsCount || 1));
    const startDt = toDate(shift.startTime);
    let endDt = toDate(shift.endTime);
    if (endDt <= startDt) endDt = new Date(endDt.getTime() + 24 * 3_600_000);

    let cursor = new Date(startDt);
    while (cursor < endDt) {
      const boundary = nextBoundary(cursor);
      const segEnd = boundary < endDt ? boundary : endDt;
      const segHours = (segEnd.getTime() - cursor.getTime()) / 3_600_000;
      if (segHours <= 0) break;

      const key = `${getDayType(cursor)}_${getSlot(cursor.getHours())}`;
      if (!hMap.has(key)) {
        hMap.set(key, 0);
        order.push(key);
      }
      hMap.set(key, (hMap.get(key) ?? 0) + segHours * guards);
      cursor = new Date(segEnd);
    }
  });

  const dayTypes: string[] = [];
  order.forEach((k) => {
    const dt = k.split("_").slice(0, -1).join("_");
    if (!dayTypes.includes(dt)) dayTypes.push(dt);
  });

  let total = 0;
  dayTypes.forEach((dt) => {
    const dayH = hMap.get(`${dt}_day`) ?? 0;
    const nightH = hMap.get(`${dt}_night`) ?? 0;
    total +=
      dayH * (r.charge[dt]?.day ?? 0) + nightH * (r.charge[dt]?.night ?? 0);
  });
  return total;
};

export type AdminFinancials = {
  base_total_inc_gst: number;
  discount_applied: number;
  amount_to_charge_today: number;
  balance_deferred: number;
};

/**
 * Returns the financials block for an admin "full payment" job, or throws if
 * the charge rates cannot be loaded.
 */
export const calcAdminFinancials = async (
  shifts: { startTime: any; endTime: any; guardsCount?: number }[],
  jobLevel: number,
): Promise<AdminFinancials> => {
  const token = await getAuthToken();
  if (!token) throw new Error("No auth token");

  const res = await axios.get(`${BASE_URL}/get-chargerates`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (
    !res.data?.success ||
    !Array.isArray(res.data?.data) ||
    res.data.data.length === 0
  ) {
    throw new Error("Invalid rates response");
  }

  const lvl = parseInt(String(jobLevel ?? "1"), 10) || 1;
  const r =
    res.data.data.find((i: any) => parseInt(String(i.level), 10) === lvl) ??
    res.data.data[0];

  const rates: RatesConfig = {
    charge: {
      weekday: {
        day: Number(r.def_metro_mon_to_fri_day_rate || 0),
        night: Number(r.def_metro_mon_to_fri_night_rate || 0),
      },
      fri: {
        day: Number(r.def_metro_mon_to_fri_day_rate || 0),
        night: Number(r.def_metro_mon_to_fri_night_rate || 0),
      },
      sat: {
        day: Number(r.def_metro_sat_day_rate || 0),
        night: Number(r.def_metro_sat_night_rate || 0),
      },
      sun: {
        day: Number(r.def_metro_sun_day_rate || 0),
        night: Number(r.def_metro_sun_night_rate || 0),
      },
      pub_holi: {
        day: Number(r.def_metro_pub_holi_day_rate || 0),
        night: Number(r.def_metro_pub_holi_night_rate || 0),
      },
    },
  };

  const subtotal = calcChargeTotal(shifts, rates);
  const discountAmount = parseFloat((subtotal * 0.05).toFixed(2));
  const discountedSubtotal = parseFloat((subtotal - discountAmount).toFixed(2));
  const gst = parseFloat((discountedSubtotal * 0.1).toFixed(2));
  const fullPayAmount = parseFloat((discountedSubtotal + gst).toFixed(2));

  return {
    base_total_inc_gst: fullPayAmount,
    discount_applied: discountAmount,
    amount_to_charge_today: fullPayAmount,
    balance_deferred: 0,
  };
};
