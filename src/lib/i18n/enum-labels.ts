import {
  APPOINTMENT_STATUS_LABELS,
  COMPENSATION_ENTRY_TYPE_LABELS,
  COMPENSATION_RULE_TYPE_LABELS,
  INVENTORY_MOVEMENT_TYPE_LABELS,
  INVENTORY_UNIT_LABELS,
  INVOICE_STATUS_LABELS,
  PATIENT_STATUS_LABELS,
  PAYMENT_METHOD_LABELS,
  PAYMENT_TYPE_LABELS,
  PURCHASE_ORDER_STATUS_LABELS,
  RECALL_STATUS_LABELS,
  STAFF_ROLE_LABELS,
  TOOTH_CONDITION_LABELS,
  TOOTH_EVENT_TYPE_LABELS,
  TOOTH_STATUS_LABELS,
  TREATMENT_PLAN_ITEM_PRIORITY_LABELS,
  TREATMENT_PLAN_ITEM_STATUS_LABELS,
  TREATMENT_PLAN_STATUS_LABELS,
} from "@/types/domain";
import type { Locale } from "@/lib/i18n/types";
import { GENDER_LABELS, MEDICAL_FLAG_LABELS } from "@/lib/patients/utils";

/**
 * Display labels for every database enum, per locale. English reuses the
 * existing *_LABELS maps in types/domain.ts (the single English source);
 * Arabic is typed against the same keys, so adding an enum value without
 * its Arabic label is a type error, not a silently English badge.
 *
 * Server code: enumLabels(await getLocale()). Client code:
 * useEnumLabels(). Anywhere in JSX (server or client tree):
 * <EnumLabel kind="appointmentStatus" value={status} />.
 */
const en = {
  appointmentStatus: APPOINTMENT_STATUS_LABELS,
  staffRole: STAFF_ROLE_LABELS,
  patientStatus: PATIENT_STATUS_LABELS,
  invoiceStatus: INVOICE_STATUS_LABELS,
  paymentMethod: PAYMENT_METHOD_LABELS,
  paymentType: PAYMENT_TYPE_LABELS,
  treatmentPlanStatus: TREATMENT_PLAN_STATUS_LABELS,
  treatmentPlanItemStatus: TREATMENT_PLAN_ITEM_STATUS_LABELS,
  treatmentPlanItemPriority: TREATMENT_PLAN_ITEM_PRIORITY_LABELS,
  recallStatus: RECALL_STATUS_LABELS,
  compensationRuleType: COMPENSATION_RULE_TYPE_LABELS,
  compensationEntryType: COMPENSATION_ENTRY_TYPE_LABELS,
  inventoryUnit: INVENTORY_UNIT_LABELS,
  purchaseOrderStatus: PURCHASE_ORDER_STATUS_LABELS,
  inventoryMovementType: INVENTORY_MOVEMENT_TYPE_LABELS,
  toothStatus: TOOTH_STATUS_LABELS,
  toothCondition: TOOTH_CONDITION_LABELS,
  toothEventType: TOOTH_EVENT_TYPE_LABELS,
  gender: GENDER_LABELS as Record<keyof typeof GENDER_LABELS, string>,
  medicalFlag: MEDICAL_FLAG_LABELS as Record<keyof typeof MEDICAL_FLAG_LABELS, string>,
};

export type EnumLabels = typeof en;
export type EnumKind = keyof EnumLabels;

const ar: EnumLabels = {
  appointmentStatus: {
    scheduled: "محجوز",
    confirmed: "مؤكد",
    checked_in: "تم الحضور",
    waiting: "في الانتظار",
    in_treatment: "قيد العلاج",
    completed: "مكتمل",
    cancelled: "ملغي",
    no_show: "لم يحضر",
  },
  staffRole: {
    super_admin: "مدير النظام",
    admin: "مدير",
    doctor: "طبيب",
    assistant: "مساعد",
    reception: "استقبال",
    accounting: "حسابات",
  },
  patientStatus: {
    active: "نشط",
    inactive: "غير نشط",
    archived: "مؤرشف",
  },
  invoiceStatus: {
    draft: "مسودة",
    unpaid: "غير مدفوعة",
    partially_paid: "مدفوعة جزئيًا",
    paid: "مدفوعة",
    cancelled: "ملغاة",
  },
  paymentMethod: {
    cash: "نقدي",
    visa: "فيزا",
    bank_transfer: "تحويل بنكي",
    wallet: "محفظة إلكترونية",
    other: "أخرى",
  },
  paymentType: {
    payment: "دفعة",
    refund: "استرداد",
  },
  treatmentPlanStatus: {
    draft: "مسودة",
    active: "نشطة",
    completed: "مكتملة",
    abandoned: "متوقفة",
  },
  treatmentPlanItemStatus: {
    planned: "مخطط",
    accepted: "مقبول",
    postponed: "مؤجل",
    rejected: "مرفوض",
    in_progress: "جارٍ",
    completed: "مكتمل",
  },
  treatmentPlanItemPriority: {
    normal: "عادي",
    high: "مرتفع",
    urgent: "عاجل",
  },
  recallStatus: {
    due: "مستحق",
    scheduled: "محجوز",
    completed: "مكتمل",
    dismissed: "مستبعد",
  },
  compensationRuleType: {
    percentage: "نسبة من الفاتورة",
    fixed: "مبلغ ثابت لكل إجراء",
    hybrid: "مختلط (أساسي + نسبة)",
  },
  compensationEntryType: {
    earning: "مستحق",
    reversal: "عكس قيد",
    correction: "تصحيح",
    unresolved: "غير محسوم (لا توجد نسبة محددة)",
  },
  inventoryUnit: {
    piece: "قطعة",
    box: "علبة",
    pack: "عبوة",
    ml: "مل",
    l: "لتر",
    g: "جم",
    kg: "كجم",
  },
  purchaseOrderStatus: {
    draft: "مسودة",
    ordered: "تم الطلب",
    partially_received: "مستلم جزئيًا",
    received: "مستلم",
    cancelled: "ملغي",
  },
  inventoryMovementType: {
    receive: "استلام",
    consumption: "استهلاك",
    adjustment: "تسوية",
    expiration: "منتهي الصلاحية",
  },
  toothStatus: {
    present: "موجود",
    missing: "مفقود",
    unerupted: "لم يبزغ",
  },
  toothCondition: {
    caries: "تسوس",
    filling: "حشو",
    crown: "تاج",
    root_canal: "علاج عصب",
    watch: "تحت المتابعة",
    other: "أخرى",
  },
  toothEventType: {
    observation: "ملاحظة",
    state_changed: "تغيّر الحالة",
  },
  gender: {
    male: "ذكر",
    female: "أنثى",
    other: "آخر",
    unspecified: "يفضّل عدم الذكر",
  },
  medicalFlag: {
    is_pregnant: "حمل",
    is_smoker: "تدخين",
    has_hypertension: "ضغط الدم",
    has_diabetes: "السكري",
    has_heart_disease: "أمراض القلب",
    has_bleeding_disorder: "اضطراب نزيف",
  },
};

const BY_LOCALE: Record<Locale, EnumLabels> = { en, ar };

export function enumLabels(locale: Locale): EnumLabels {
  return BY_LOCALE[locale];
}

/** Label for one value, falling back to the raw value if it's unknown (e.g. a newer enum value than this build knows). */
export function enumLabel<K extends EnumKind>(locale: Locale, kind: K, value: string): string {
  const map = BY_LOCALE[locale][kind] as Record<string, string>;
  return map[value] ?? value;
}
