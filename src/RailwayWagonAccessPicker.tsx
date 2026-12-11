import { railwayWagonAccessOptions } from "./content.js";
import {
  readRailwayWagonAccessRoles,
  type RailwayWagonAccess,
} from "./contracts/railwayWagons.js";
import {
  productWarehouseAccessOptions,
  readProductWarehouseAccessRoles,
  type ProductWarehouseAccess,
} from "./contracts/productWarehouse.js";

/**
 * Набор ролей внутри вкладки: «Только просмотр» — отсутствие ролей, остальные
 * галочки можно совмещать. Общий для «ЖД Вагонов» и «Оперативного склада».
 */
function RoleAccessPicker<Role extends string>({
  options,
  roles,
  disabled,
  label,
  onChange,
}: {
  options: ReadonlyArray<{ id: Role | "view"; label: string }>;
  roles: readonly Role[];
  disabled: boolean;
  label: string;
  onChange: (roles: Role[]) => void;
}) {
  return (
    <div className="admin-railway-role-picker" role="group" aria-label={label}>
      <span className="admin-railway-role-picker-title">Роли в разделе</span>
      {options.map((option) => (
        <label key={option.id} className="admin-account-protection-control">
          <input
            type="checkbox"
            disabled={disabled}
            checked={option.id === "view"
              ? roles.length === 0
              : roles.includes(option.id)}
            onChange={(event) => {
              const checked = event.currentTarget.checked;
              const role = option.id;
              if (role === "view") {
                onChange([]);
                return;
              }
              onChange(checked
                ? [...roles, role]
                : roles.filter((item) => item !== role));
            }}
          />
          <span>{option.label}</span>
        </label>
      ))}
    </div>
  );
}

export function RailwayWagonAccessPicker({
  value,
  disabled,
  label,
  onChange,
}: {
  value: RailwayWagonAccess;
  disabled: boolean;
  label: string;
  onChange: (value: RailwayWagonAccess) => void;
}) {
  return (
    <RoleAccessPicker
      options={railwayWagonAccessOptions}
      roles={readRailwayWagonAccessRoles(value)}
      disabled={disabled}
      label={label}
      onChange={(roles) => onChange(roles.length === 0 ? "view" : roles)}
    />
  );
}

export function ProductWarehouseAccessPicker({
  value,
  disabled,
  label,
  onChange,
}: {
  value: ProductWarehouseAccess;
  disabled: boolean;
  label: string;
  onChange: (value: ProductWarehouseAccess) => void;
}) {
  return (
    <RoleAccessPicker
      options={productWarehouseAccessOptions}
      roles={readProductWarehouseAccessRoles(value)}
      disabled={disabled}
      label={label}
      onChange={(roles) => onChange(roles.length === 0 ? "view" : roles)}
    />
  );
}
