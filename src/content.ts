import { assignmentInboxSourceOptions, directorAssignmentAccessOptions } from "../server/src/contracts/directorAssignments.js";
import { readClientProductName } from "./services/appEnvironment.js";
import {
  collegiumInitiativeAccessOptions,
  initiativeContourIds,
  initiativeContours,
} from "../server/src/contracts/collegiumInitiatives.js";
import type {
  AccountNavigationItem,
  AccountPosition,
  AccountType,
  BoardAssignmentAccess,
} from "./contracts/accounts";
import {
  readRailwayWagonAccessRoles,
  type RailwayWagonAccess,
  type RailwayWagonAccessLevel,
} from "./contracts/railwayWagons.js";
import { productWarehouseAccessOptions } from "./contracts/productWarehouse.js";

export type NavigationItem = {
  id: AccountNavigationItem;
  label: string;
  description: string;
  state: "active" | "locked" | "pending";
};

export type AuthOption = {
  accountType: AccountType;
  label: string;
  description: string;
  scope: string;
};

/**
 * Уровень внутри вкладки «Поручения Совета директоров». Сама вкладка выдаётся
 * галочкой, поэтому подпись уровня короткая и не повторяет название вкладки.
 */
export const boardAssignmentAccessOptions: ReadonlyArray<{
  id: Exclude<BoardAssignmentAccess, "none">;
  label: string;
}> = [
  { id: "view", label: "Только просмотр" },
  { id: "create", label: "Просмотр и создание поручений" },
  { id: "review", label: "Создание, приёмка и возврат на доработку" },
];

/**
 * Роль должности в разделе «ЖД Вагоны»: этапы заявки заполняют разные
 * должности; несколько ролей можно выдать одновременно.
 */
export const railwayWagonAccessOptions: ReadonlyArray<{
  id: Exclude<RailwayWagonAccessLevel, "none">;
  label: string;
}> = [
  { id: "view", label: "Только просмотр" },
  { id: "sales", label: "Менеджер по продажам" },
  { id: "carrier", label: "Сотрудник по работе с РЖД" },
  { id: "logistics", label: "Директор по логистике" },
  { id: "dispatcher", label: "Диспетчер" },
];

export function formatRailwayWagonAccess(access: RailwayWagonAccess) {
  const roles = readRailwayWagonAccessRoles(access);
  return railwayWagonAccessOptions
    .filter(({ id }) => id === "view" ? roles.length === 0 : roles.includes(id))
    .map(({ label }) => label)
    .join(", ");
}

/**
 * Задача 153: аккаунту, которому доступны оба контура инициатив, левая панель
 * показывает один пункт; название и описание статичны, не серверные.
 */
export const initiativesMergedNavigation = {
  label: "Инициативы",
  description: "Идеи, заседания и протоколы",
};

/**
 * Вкладки, где доступ делится на уровни: галочка выдаёт саму вкладку, а
 * список или галочки рядом — полномочия внутри неё. Каталог общий для формы
 * должности и массового переключателя доступа.
 */
export const navigationAccessLevels: Partial<Record<AccountNavigationItem, {
  title: string;
  options: ReadonlyArray<{ id: string; label: string }>;
}>> = {
  "business.assignments": { title: "Получение поручений", options: assignmentInboxSourceOptions },
  // Задача 146: просмотр всего реестра ГД без постановки и контроля.
  "business.director_assignments": {
    title: "Уровень доступа",
    options: directorAssignmentAccessOptions,
  },
  "business.board_assignments": {
    title: "Уровень доступа",
    options: boardAssignmentAccessOptions,
  },
  "business.railway_wagons": {
    title: "Роли в разделе",
    options: railwayWagonAccessOptions,
  },
  "business.product_warehouse": {
    title: "Роли в разделе",
    options: productWarehouseAccessOptions,
  },
  // Задача 153: уровень вкладки каждого контура инициатив, подписи — из описателя контура.
  ...Object.fromEntries(initiativeContourIds.map((contourId) => [
    initiativeContours[contourId].navigationItem,
    { title: initiativeContours[contourId].terms.levelTitle, options: collegiumInitiativeAccessOptions },
  ])),
};

export const shellCopy = {
  productName: readClientProductName(),
  visualDirection: "Industrial Finance Operations",
  authTitle: "Выбор доступа",
  authLead: "Выберите должность для проверки интерфейса.",
  authLoading: "Проверяем вход.",
  sessionError: "Не удалось войти.",
};

export const accountTypeLabels: Record<AccountType, string> = {
  admin: "Администратор",
  business_owner: "Владелец бизнеса",
  worker: "Работник",
  dispatcher: "Диспетчер",
};

export const accountPositionLabels: Record<string, string> = {
  administrator: "Администратор",
  business_owner: "Владелец бизнеса",
  board_chair: "Председатель совета директоров",
  board_deputy_chair: "Заместитель председателя Совета директоров",
  board_assignment_reviewer: "Член Совета директоров с правом приёмки поручений",
  board_member: "Член совета директоров",
  general_director: "Генеральный директор",
  economist: "Экономист",
  laboratory_assistant: "Лаборант",
  worker: "Работник",
  dispatcher: "Диспетчер",
};

export const authOptions: AuthOption[] = [
  {
    accountType: "business_owner",
    label: "Владелец бизнеса",
    description: "Открывает обзор и журнал диспетчерских регистраций.",
    scope: "Руководитель",
  },
  {
    accountType: "worker",
    label: "Работник",
    description: "Видит только свои рабочие действия.",
    scope: "Работник",
  },
  {
    accountType: "dispatcher",
    label: "Диспетчер",
    description: "Выбирает одну из диспетчерских форм и отправляет регистрацию.",
    scope: "Диспетчер",
  },
  {
    accountType: "admin",
    label: "Администратор",
    description: "Просматривает кабинеты и БД.",
    scope: "Администратор",
  },
];

export const navigationItemsByAccountType: Record<AccountType, NavigationItem[]> = {
  admin: [
    {
      id: "admin.account_preview",
      label: "Предпросмотр",
      description: "Аккаунты и рабочие вкладки",
      state: "active",
    },
    {
      id: "admin.accounts",
      label: "Учётные записи",
      description: "Логины, пароли и создание доступов",
      state: "pending",
    },
    {
      id: "admin.navigation",
      label: "Вкладки",
      description: "Порядок вкладок в левой панели",
      state: "pending",
    },
    {
      id: "admin.user_actions",
      label: "Действия пользователей",
      description: "Входы, формы, изменения и просмотры",
      state: "pending",
    },
    {
      id: "admin.database",
      label: "БД",
      description: "Таблицы и строки сервера",
      state: "pending",
    },
  ],
  business_owner: [
    {
      id: "business.overview",
      label: "Обзор",
      description: "Статусы по участкам",
      state: "active",
    },
    {
      id: "business.dispatcher",
      label: "Диспетчерская",
      description: "Регистрации, фильтры и счётчики",
      state: "pending",
    },
    {
      id: "business.production",
      label: "Производство",
      description: "Просмотр каталога вагонов для руководства",
      state: "active",
    },
    {
      id: "business.work",
      label: "Работа",
      description: "Рабочие формы отдельно",
      state: "active",
    },
    {
      id: "business.production_plan",
      label: "План выработки",
      description: "Месячный план по рабочим дням",
      state: "active",
    },
    {
      id: "business.refractory_shop",
      label: "Огнеупорный цех",
      description: "Три сменные таблицы ОЦ",
      state: "active",
    },
    {
      id: "business.laboratory_results",
      label: "Результаты испытаний",
      description: "Банки и лабораторные журналы",
      state: "active",
    },
    {
      id: "business.laboratory_review",
      label: "Лаборатория",
      description: "Просмотр результатов испытаний",
      state: "active",
    },
    { id: "business.assignments", label: "Поручения", description: "Просмотр, исполнение, приёмка и создание поручений", state: "active" },
    { id: "business.director_assignments", label: "Поручения генерального директора", description: "Права реестра ГД в разделе «Поручения»", state: "active" },
    { id: "business.personnel", label: "Сотрудники", description: "Справочник АУП и ИТР", state: "active" },
    {
      id: "business.board_assignments",
      label: "Поручения Совета директоров",
      description: "Права реестра СД в разделе «Поручения»",
      state: "active",
    },
    { id: "business.collegium_assignments", label: "Поручения Коллегии", description: "Создание и контроль в разделе «Поручения»", state: "active" },
    { id: "business.collegium_initiatives", label: "Инициативы Коллегии", description: "Идеи, заседания и протоколы Коллегии", state: "active" },
    { id: "business.manager_initiatives", label: "Инициативы Управленцев", description: "Идеи, заседания и протоколы Управленцев", state: "active" },
    {
      id: "business.warehouse_1c",
      label: "Склад 1С",
      description: "Остатки и движение по складу из 1С",
      state: "active",
    },
    {
      id: "business.railway_wagons",
      label: "ЖД Вагоны",
      description: "Заявки на вагоны и движение по маршруту",
      state: "active",
    },
    {
      id: "business.product_warehouse",
      label: "Оперативный складской учёт",
      description: "Остатки готовой продукции, брони и движение по складу",
      state: "active",
    },
    {
      id: "business.nomenclature",
      label: "Номенклатура",
      description: "Журнал марок изделий: добавление, правка, объединение и архивирование",
      state: "active",
    },
    {
      id: "business.settings",
      label: "Настройки",
      description: "Способы получения сообщений",
      state: "active",
    },
    {
      id: "business.user_actions",
      label: "Действия пользователей",
      description: "Действия сотрудников бизнеса",
      state: "pending",
    },
  ],
  worker: [],
  dispatcher: [
    {
      id: "business.dispatcher_form",
      label: "Форма",
      description: "Выбор и отправка регистрации",
      state: "active",
    },
  ],
};

export const nonAdminNavigationItems: NavigationItem[] = [
  ...navigationItemsByAccountType.business_owner,
  ...navigationItemsByAccountType.dispatcher,
];

export const defaultNavigationOrder: AccountNavigationItem[] = [
  ...nonAdminNavigationItems.map(({ id }) => id),
  ...navigationItemsByAccountType.admin.map(({ id }) => id),
];

/**
 * Hint shown next to an assignment action (board, general director, Collegium)
 * when its required comment is empty: the button stays clickable and explains
 * what is missing instead of silently doing nothing (task 144).
 */
export const assignmentCommentRequiredHints = {
  record_progress: "Напишите комментарий, чтобы сохранить промежуточный результат.",
  submit_for_review: "Напишите комментарий, чтобы отправить поручение на проверку.",
  return_for_revision: "Напишите комментарий, чтобы вернуть поручение на доработку.",
  complete: "Напишите комментарий, чтобы принять исполнение.",
  close: "Напишите комментарий, чтобы закрыть поручение.",
} as const;

export const assignmentClosingDateHint =
  "Укажите дату исполнения: не раньше даты постановки и не позже сегодняшнего дня.";
