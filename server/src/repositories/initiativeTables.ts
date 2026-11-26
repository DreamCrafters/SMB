import { readInitiativeContour, type InitiativeContourId } from "../contracts/collegiumInitiatives.js";

/**
 * Задача 153: таблицы контуров инициатив. Это единственное место, где названы
 * таблицы контура: репозитории берут их отсюда по `contourId`, поэтому запрос
 * контура не может обратиться к данным другого. Состав таблиц у контуров один,
 * а новый контур добавляется сюда и миграцией.
 */
export const initiativeTableKeys = [
  "initiatives",
  "revisions",
  "numberSequences",
  "reference",
  "comments",
  "attachments",
  "attachmentContents",
  "meetings",
  "reminderDeliveries",
  "settings",
  "effectGroups",
  "effectGroupMembers",
] as const;

export type InitiativeTableKey = (typeof initiativeTableKeys)[number];
export type InitiativeTables = Record<InitiativeTableKey, string>;

export const initiativeTables = {
  collegium: {
    initiatives: "collegium_initiatives",
    revisions: "collegium_initiative_revisions",
    numberSequences: "collegium_number_sequences",
    reference: "collegium_initiative_reference",
    comments: "collegium_initiative_comments",
    attachments: "collegium_attachments",
    attachmentContents: "collegium_attachment_contents",
    meetings: "collegium_meetings",
    reminderDeliveries: "collegium_reminder_deliveries",
    settings: "collegium_initiative_settings",
    effectGroups: "collegium_effect_groups",
    effectGroupMembers: "collegium_effect_group_members",
  },
  managers: {
    initiatives: "manager_initiatives",
    revisions: "manager_initiative_revisions",
    numberSequences: "manager_initiative_number_sequences",
    reference: "manager_initiative_reference",
    comments: "manager_initiative_comments",
    attachments: "manager_initiative_attachments",
    attachmentContents: "manager_initiative_attachment_contents",
    meetings: "manager_initiative_meetings",
    reminderDeliveries: "manager_initiative_reminder_deliveries",
    settings: "manager_initiative_settings",
    effectGroups: "manager_initiative_effect_groups",
    effectGroupMembers: "manager_initiative_effect_group_members",
  },
} as const satisfies Record<InitiativeContourId, InitiativeTables>;

/** Неизвестный контур — ошибка, а не молчаливый переход к таблицам другого контура. */
export function readInitiativeTables(contourId: InitiativeContourId): InitiativeTables {
  return initiativeTables[readInitiativeContour(contourId).id];
}
