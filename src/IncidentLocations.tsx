import { useEffect, useState, type FormEvent } from "react";
import {
  incidentLocationNameMaxLength,
  validateIncidentLocationName,
  type IncidentLocation,
} from "../server/src/contracts/incidentLocations";
import { LoadingIndicator } from "./LoadingIndicator";
import {
  addIncidentLocation,
  deleteIncidentLocation,
  requestIncidentLocations,
} from "./services/incidentLocations";
import type { ShowToast } from "./services/toastStack";

type SiteLocation = Extract<IncidentLocation, { source: "site" }>;

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; locations: IncidentLocation[]; isSheetUnavailable: boolean };

/** «Учётные записи → Справочники»: варианты поля «Место (цех/участок)» анкеты инцидента. */
export function IncidentLocationsWorkspace({ onShowToast }: { onShowToast: ShowToast }) {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [draft, setDraft] = useState("");
  const [status, setStatus] = useState("");
  const [pendingAction, setPendingAction] = useState<string>();
  const [confirmingId, setConfirmingId] = useState<string>();

  useEffect(() => {
    const controller = new AbortController();
    void requestIncidentLocations({ signal: controller.signal }).then((result) => {
      if (controller.signal.aborted) return;
      setState(result.status === "ready" ? result : { status: "error", message: result.message });
    });
    return () => controller.abort();
  }, []);

  /** After a refused change the list may be stale (another administrator changed it): read it again. */
  async function reload() {
    const result = await requestIncidentLocations();
    if (result.status === "ready") setState(result);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingAction !== undefined) return;
    const validation = validateIncidentLocationName(draft);
    if (!validation.ok) {
      setStatus(validation.message);
      return;
    }
    setStatus("");
    setPendingAction("add");
    const result = await addIncidentLocation(validation.value);
    setPendingAction(undefined);
    if (result.status !== "ready") {
      setStatus(result.message);
      void reload();
      return;
    }
    setState(result);
    setDraft("");
    onShowToast(
      "Место добавлено",
      `«${validation.value}» появилось в анкете «Открытие инцидента».`,
      "success",
    );
  }

  async function remove(location: SiteLocation) {
    if (pendingAction !== undefined) return;
    setStatus("");
    setPendingAction(location.id);
    const result = await deleteIncidentLocation(location.id);
    setPendingAction(undefined);
    setConfirmingId(undefined);
    if (result.status !== "ready") {
      setStatus(result.message);
      void reload();
      return;
    }
    setState(result);
    onShowToast(
      "Место удалено",
      `«${location.name}» больше не предлагается в анкете. Сохранённые инциденты не меняются.`,
      "success",
    );
  }

  const isBusy = pendingAction !== undefined;

  return (
    <section className="incident-locations-workspace" aria-label="Справочники">
      <div className="section-heading notification-admin-heading">
        <div>
          <span className="eyebrow">Справочники</span>
          <h2>Места инцидентов</h2>
          <p>
            Варианты поля «Место (цех/участок)» в анкете «Открытие инцидента».
            Добавленное место сразу появляется у диспетчеров. Места из
            Google-таблицы меняются в самой таблице.
          </p>
        </div>
      </div>

      <form className="data-entry-form incident-locations-form" onSubmit={(event) => void submit(event)}>
        <label>
          <span>Новое место</span>
          <input
            aria-describedby={status.length > 0 ? "incident-locations-status" : undefined}
            disabled={state.status !== "ready"}
            maxLength={incidentLocationNameMaxLength}
            placeholder="Например: Цех обжига шамота"
            value={draft}
            onChange={(event) => {
              const value = event.currentTarget.value;
              setDraft(value);
            }}
          />
        </label>
        <button
          className="primary-button"
          disabled={isBusy || state.status !== "ready"}
          type="submit"
        >
          {pendingAction === "add" ? "Добавляем…" : "Добавить"}
        </button>
      </form>

      {status.length > 0 ? (
        <p className="admin-accounts-status-message" id="incident-locations-status" role="status">
          {status}
        </p>
      ) : null}

      {state.status === "ready" && state.isSheetUnavailable ? (
        <p className="admin-accounts-status-message" role="status">
          Google-таблица сейчас не читается: ниже только места, добавленные на сайте.
          Пока таблица недоступна, диспетчер вводит место текстом.
        </p>
      ) : null}

      {state.status === "loading" ? (
        <LoadingIndicator label="Загружаем места инцидентов…" />
      ) : state.status === "error" ? (
        <p className="admin-accounts-status-message" role="status">{state.message}</p>
      ) : state.locations.length === 0 ? (
        <p className="dispatcher-status-line">
          Мест пока нет: диспетчер вводит место текстом. Добавьте первое место, и поле станет выпадающим списком.
        </p>
      ) : (
        <ul className="incident-locations-list" aria-label="Места инцидентов">
          {state.locations.map((location) => (
            <li
              className="incident-location-row"
              key={location.source === "site" ? location.id : `sheet:${location.name}`}
            >
              <div className="incident-location-text">
                <strong>{location.name}</strong>
                <span className="incident-location-source">{describeSource(location)}</span>
              </div>
              {location.source === "site" ? (
                confirmingId === location.id ? (
                  <div className="incident-location-actions">
                    <span className="incident-location-confirm">Убрать из списка?</span>
                    <button
                      className="secondary-button secondary-button-danger"
                      disabled={isBusy}
                      type="button"
                      onClick={() => void remove(location)}
                    >
                      {pendingAction === location.id ? "Удаляем…" : "Да, удалить"}
                    </button>
                    <button
                      className="secondary-button"
                      disabled={isBusy}
                      type="button"
                      onClick={() => setConfirmingId(undefined)}
                    >
                      Отмена
                    </button>
                  </div>
                ) : (
                  <div className="incident-location-actions">
                    <button
                      aria-label={`Удалить место «${location.name}»`}
                      className="secondary-button"
                      disabled={isBusy}
                      type="button"
                      onClick={() => setConfirmingId(location.id)}
                    >
                      Удалить
                    </button>
                  </div>
                )
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function describeSource(location: IncidentLocation) {
  if (location.source === "google_sheets") return "Из Google-таблицы";
  const date = new Date(location.addedAt);
  const day = Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("ru-RU", { timeZone: "Europe/Moscow" });
  const author = location.addedByDisplayName.trim();
  return ["Добавлено на сайте", [author, day].filter((part) => part.length > 0).join(", ")]
    .filter((part) => part.length > 0)
    .join(": ");
}
