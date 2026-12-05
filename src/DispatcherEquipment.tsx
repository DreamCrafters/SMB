import { useEffect, useState, type FormEvent } from "react";
import {
  dispatcherEquipmentNameMaxLength,
  suggestDispatcherEquipmentAfterId,
  validateDispatcherEquipmentName,
  type DispatcherEquipmentAddRequest,
  type DispatcherEquipmentItem,
} from "../server/src/contracts/dispatcherEquipment";
import { LoadingIndicator } from "./LoadingIndicator";
import {
  addDispatcherEquipment,
  removeDispatcherEquipment,
  requestDispatcherEquipment,
} from "./services/dispatcherEquipment";
import type { ShowToast } from "./services/toastStack";

type LoadState =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "ready"; equipment: DispatcherEquipmentItem[] };

/** Место новой позиции в списке: `end`, `start` или `after:<id>`. */
type Placement = string;

const placementAtEnd = "end";
const placementAtStart = "start";

/** «Учётные записи → Справочники»: позиции анкеты «Оборудование» дневного отчёта. */
export function DispatcherEquipmentWorkspace({ onShowToast }: { onShowToast: ShowToast }) {
  const [state, setState] = useState<LoadState>({ status: "loading" });
  const [draft, setDraft] = useState("");
  // Пока место не выбрано вручную, его предлагает группа названия («Пресс №9» — за прессами).
  const [chosenPlacement, setChosenPlacement] = useState<Placement>();
  const [status, setStatus] = useState("");
  const [pendingAction, setPendingAction] = useState<string>();
  const [confirmingId, setConfirmingId] = useState<string>();

  useEffect(() => {
    const controller = new AbortController();
    void requestDispatcherEquipment({ signal: controller.signal }).then((result) => {
      if (controller.signal.aborted) return;
      setState(result.status === "ready" ? result : { status: "error", message: result.message });
    });
    return () => controller.abort();
  }, []);

  const equipment = state.status === "ready" ? state.equipment : [];
  const suggestedAfterId = suggestDispatcherEquipmentAfterId(equipment, draft);
  const placement = chosenPlacement !== undefined && isKnownPlacement(chosenPlacement, equipment)
    ? chosenPlacement
    : suggestedAfterId === undefined ? placementAtEnd : `after:${suggestedAfterId}`;

  /** After a refused change the list may be stale (another administrator changed it): read it again. */
  async function reload() {
    const result = await requestDispatcherEquipment();
    if (result.status === "ready") setState(result);
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pendingAction !== undefined) return;
    const validation = validateDispatcherEquipmentName(draft);
    if (!validation.ok) {
      setStatus(validation.message);
      return;
    }
    setStatus("");
    setPendingAction("add");
    const result = await addDispatcherEquipment(toAddRequest(validation.value, placement));
    setPendingAction(undefined);
    if (result.status !== "ready") {
      setStatus(result.message);
      void reload();
      return;
    }
    setState(result);
    setDraft("");
    setChosenPlacement(undefined);
    onShowToast(
      "Оборудование добавлено",
      `«${validation.value}» появилось в анкете «Оборудование» и требуется в дневном отчёте.`,
      "success",
    );
  }

  async function remove(item: DispatcherEquipmentItem) {
    if (pendingAction !== undefined) return;
    setStatus("");
    setPendingAction(item.id);
    const result = await removeDispatcherEquipment(item.id);
    setPendingAction(undefined);
    setConfirmingId(undefined);
    if (result.status !== "ready") {
      setStatus(result.message);
      void reload();
      return;
    }
    setState(result);
    onShowToast(
      "Оборудование убрано",
      `«${item.name}» больше не требуется в дневном отчёте. Отправленные отчёты не меняются.`,
      "success",
    );
  }

  const isBusy = pendingAction !== undefined;

  return (
    <section className="dispatcher-equipment-workspace" aria-label="Оборудование дневного отчёта">
      <div className="section-heading notification-admin-heading">
        <div>
          <span className="eyebrow">Справочники</span>
          <h2>Оборудование дневного отчёта</h2>
          <p>
            Позиции анкеты «Оборудование». Диспетчер заполняет каждую из них в
            дневном отчёте; порядок списка — порядок анкеты и рассылки. Убранная
            позиция больше не требуется в отчёте, отправленные отчёты не меняются.
          </p>
        </div>
      </div>

      <form className="data-entry-form dispatcher-equipment-form" onSubmit={(event) => void submit(event)}>
        <label className="dispatcher-equipment-name">
          <span>Новое оборудование</span>
          <input
            aria-describedby={status.length > 0 ? "dispatcher-equipment-status" : undefined}
            disabled={state.status !== "ready"}
            maxLength={dispatcherEquipmentNameMaxLength}
            placeholder="Например: Пресс №9"
            value={draft}
            onChange={(event) => {
              const value = event.currentTarget.value;
              setDraft(value);
            }}
          />
        </label>
        <label className="dispatcher-equipment-placement">
          <span>Поставить</span>
          <select
            disabled={state.status !== "ready"}
            value={placement}
            onChange={(event) => {
              const value = event.currentTarget.value;
              setChosenPlacement(value);
            }}
          >
            <option value={placementAtEnd}>В конец списка</option>
            <option value={placementAtStart}>В начало списка</option>
            {equipment.map((item) => (
              <option key={item.id} value={`after:${item.id}`}>
                После «{item.name}»
              </option>
            ))}
          </select>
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
        <p className="admin-accounts-status-message" id="dispatcher-equipment-status" role="status">
          {status}
        </p>
      ) : null}

      {state.status === "loading" ? (
        <LoadingIndicator label="Загружаем список оборудования…" />
      ) : state.status === "error" ? (
        <p className="admin-accounts-status-message" role="status">{state.message}</p>
      ) : state.equipment.length === 0 ? (
        <p className="dispatcher-status-line">
          Оборудования пока нет: анкету «Оборудование» нельзя отправить. Добавьте первую позицию.
        </p>
      ) : (
        <ol className="incident-locations-list dispatcher-equipment-list" aria-label="Оборудование дневного отчёта">
          {state.equipment.map((item, index) => (
            <li className="incident-location-row" key={item.id}>
              <div className="incident-location-text">
                <strong>
                  <span className="dispatcher-equipment-number">{index + 1}.</span> {item.name}
                </strong>
                <span className="incident-location-source">{describeAddition(item)}</span>
              </div>
              {confirmingId === item.id ? (
                <div className="incident-location-actions">
                  <span className="incident-location-confirm">Убрать из дневного отчёта?</span>
                  <button
                    className="secondary-button secondary-button-danger"
                    disabled={isBusy}
                    type="button"
                    onClick={() => void remove(item)}
                  >
                    {pendingAction === item.id ? "Убираем…" : "Да, убрать"}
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
                    aria-label={`Убрать «${item.name}» из дневного отчёта`}
                    className="secondary-button"
                    disabled={isBusy}
                    type="button"
                    onClick={() => setConfirmingId(item.id)}
                  >
                    Убрать
                  </button>
                </div>
              )}
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

function isKnownPlacement(placement: Placement, equipment: readonly DispatcherEquipmentItem[]) {
  return placement === placementAtEnd ||
    placement === placementAtStart ||
    equipment.some((item) => placement === `after:${item.id}`);
}

function toAddRequest(name: string, placement: Placement): DispatcherEquipmentAddRequest {
  if (placement === placementAtStart) return { name, afterId: null };
  if (placement.startsWith("after:")) return { name, afterId: placement.slice("after:".length) };
  return { name };
}

function describeAddition(item: DispatcherEquipmentItem) {
  const date = new Date(item.addedAt);
  const day = Number.isNaN(date.getTime())
    ? ""
    : date.toLocaleDateString("ru-RU", { timeZone: "Europe/Moscow" });
  const author = item.addedByDisplayName.trim();
  const parts = [author, day].filter((part) => part.length > 0);
  return parts.length === 0 ? "" : `Добавлено: ${parts.join(", ")}`;
}
